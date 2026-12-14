-- Saying "I can't go" gives the event back, and the other adults are asked.
--
--   Family A: alice (owner), bob (member), carol (admin), vera (viewer): adults
--             leo (member, child)
begin;
select plan(26);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.com', '{"display_name": "Alice"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.com', '{"display_name": "Bob"}'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@example.com', '{"display_name": "Carol"}'),
  ('00000000-0000-0000-0000-00000000000e', 'leo.decline@example.com', '{"display_name": "Leo"}'),
  ('00000000-0000-0000-0000-00000000000f', 'vera.decline@example.com', '{"display_name": "Vera"}');

set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select set_config('test.family_a', public.create_family('Family A')::text, true);

reset role;
insert into public.family_members (family_id, user_id, role, kind) values
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000b', 'member', 'adult'),
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000c', 'admin', 'adult'),
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000e', 'member', 'child'),
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000f', 'viewer', 'adult');
delete from public.notifications;

-- How many times a person was told one kind of thing about one event.
create function pg_temp.told(p_user text, p_type text, p_event text)
returns bigint language sql as $$
  select count(*) from public.notifications
  where user_id = ('00000000-0000-0000-0000-00000000000' || p_user)::uuid
    and type = p_type
    and data ->> 'event_id' = current_setting('test.' || p_event);
$$;

-- A person's place in an event: whether they are in charge, and what they answered.
create function pg_temp.place(p_user text, p_event text)
returns text language sql as $$
  select case when is_responsible then 'in charge' else 'not in charge' end
    || ', ' || attendance_status
  from public.event_participants
  where user_id = ('00000000-0000-0000-0000-00000000000' || p_user)::uuid
    and event_id = current_setting('test.' || p_event)::uuid;
$$;

-- The whole file is one transaction, so the end of each change is called by hand, and
-- what was written is pushed into the past.
create function pg_temp.the_change_ends()
returns void language plpgsql as $$
begin
  set constraints all immediate;
  set constraints all deferred;
  update public.notifications set created_at = created_at - interval '1 minute';
end;
$$;

-- Who writes an event for Leo, and who is put in charge of it.
create function pg_temp.write_event(p_name text, p_title text, p_carers text[])
returns void language plpgsql as $$
declare
  v_carers uuid[] := array(
    select ('00000000-0000-0000-0000-00000000000' || c)::uuid from unnest(p_carers) as c
  );
begin
  perform set_config('test.' || p_name, public.create_event(
    current_setting('test.family_a')::uuid, p_title, null,
    now() + interval '2 days', now() + interval '2 days 1 hour', false, 'Europe/Madrid', null,
    array['00000000-0000-0000-0000-00000000000e']::uuid[] || v_carers, v_carers
  )::text, true);
end;
$$;

-- ---------------------------------------------------------------------------
-- The only adult in charge says no.
-- ---------------------------------------------------------------------------
set local role authenticated;
select pg_temp.write_event('pickup', 'School pickup', array['b']);
reset role;
select pg_temp.the_change_ends();

set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select public.respond_to_event(current_setting('test.pickup')::uuid, 'not_going');
reset role;
select is(
  pg_temp.place('b', 'pickup'), 'not in charge, not_going',
  'whoever is in charge and says they are not going stops being in charge, and the answer stays'
);
select pg_temp.the_change_ends();
select is(
  (select data ->> 'status' from public.notifications
   where user_id = '00000000-0000-0000-0000-00000000000a' and type = 'event_response'),
  'not_going',
  'the person who wrote the event is told the answer'
);
select is(
  pg_temp.told('a', 'event_needs_carer', 'pickup') || '/' || pg_temp.told('c', 'event_needs_carer', 'pickup'),
  '1/1',
  'and the other adults, the one who wrote it among them, are asked who can take it'
);
select is(pg_temp.told('b', 'event_needs_carer', 'pickup'), 0::bigint, 'the person who said no is not asked');

-- Carol takes it.
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated"}';
select public.take_event_charge(current_setting('test.pickup')::uuid);
reset role;
select pg_temp.the_change_ends();
select is(pg_temp.place('c', 'pickup'), 'in charge, going', 'any of them can take it');
select is(pg_temp.told('a', 'event_charge_taken', 'pickup'), 1::bigint, 'and the person who wrote it is told who did');

-- ---------------------------------------------------------------------------
-- Being unsure is not a no.
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select pg_temp.write_event('swimming', 'Swimming', array['b']);
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select public.respond_to_event(current_setting('test.swimming')::uuid, 'maybe');
reset role;
select pg_temp.the_change_ends();
select is(pg_temp.place('b', 'swimming'), 'in charge, maybe', 'someone who is not sure stays in charge');
select is(
  (select count(*) from public.notifications
   where type = 'event_needs_carer' and data ->> 'event_id' = current_setting('test.swimming')),
  0::bigint,
  'and nobody else is asked'
);

-- Bob has changed his mind, and then finds he cannot after all.
set local role authenticated;
select public.respond_to_event(current_setting('test.swimming')::uuid, 'going');
select public.respond_to_event(current_setting('test.swimming')::uuid, 'not_going');
reset role;
select pg_temp.the_change_ends();
select is(
  pg_temp.told('a', 'event_needs_carer', 'swimming') || '/' || pg_temp.told('c', 'event_needs_carer', 'swimming'),
  '1/1',
  'a no that comes later asks the others just the same'
);

-- Alice gives it to Bob again.
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select public.update_event(
  current_setting('test.swimming')::uuid, 'Swimming', null,
  now() + interval '2 days', now() + interval '2 days 1 hour', false, 'Europe/Madrid', null,
  array['00000000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-00000000000b']::uuid[],
  array['00000000-0000-0000-0000-00000000000b']::uuid[]
);
reset role;
select pg_temp.the_change_ends();
select is(
  pg_temp.place('b', 'swimming'), 'in charge, pending',
  'someone given the event again after saying no is asked again'
);
select is(pg_temp.told('b', 'event_assigned', 'swimming'), 2::bigint, 'and is told so');
select is(
  (select count(*) from public.notifications
   where type = 'event_needs_carer' and read_at is null
     and data ->> 'event_id' = current_setting('test.swimming')),
  0::bigint,
  'the others are no longer asked'
);

-- Bob says no again, and takes it himself later.
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select public.respond_to_event(current_setting('test.swimming')::uuid, 'not_going');
select public.take_event_charge(current_setting('test.swimming')::uuid);
reset role;
select pg_temp.the_change_ends();
select is(
  pg_temp.place('b', 'swimming'), 'in charge, going',
  'someone who said no can still take the event themselves'
);

-- ---------------------------------------------------------------------------
-- Two adults in charge, and one says no.
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select pg_temp.write_event('party', 'Birthday party', array['b', 'c']);
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select public.respond_to_event(current_setting('test.party')::uuid, 'not_going');
reset role;
select pg_temp.the_change_ends();
select is(
  pg_temp.place('b', 'party') || ' / ' || pg_temp.place('c', 'party'),
  'not in charge, not_going / in charge, pending',
  'when one of two adults in charge says no, the other stays'
);
select is(
  (select count(*) from public.notifications
   where type = 'event_needs_carer' and data ->> 'event_id' = current_setting('test.party')),
  0::bigint,
  'and nobody is asked, because the event still has someone'
);
select is(pg_temp.told('a', 'event_response', 'party'), 1::bigint, 'the person who wrote it still hears the answer');

-- ---------------------------------------------------------------------------
-- The person who wrote the event was in charge of it, and cannot go.
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select pg_temp.write_event('dentist', 'Dentist', array['a']);
reset role;
select pg_temp.the_change_ends();
set local role authenticated;
select public.respond_to_event(current_setting('test.dentist')::uuid, 'not_going');
reset role;
select pg_temp.the_change_ends();
select is(pg_temp.place('a', 'dentist'), 'not in charge, not_going', 'the same holds for the person who wrote the event');
select is(
  pg_temp.told('b', 'event_needs_carer', 'dentist') || '/' || pg_temp.told('c', 'event_needs_carer', 'dentist'),
  '1/1',
  'the other adults are asked'
);
select is(pg_temp.told('a', 'event_needs_carer', 'dentist'), 0::bigint, 'and they are not asked about their own no');

-- ---------------------------------------------------------------------------
-- Saying no, and then finding one can go after all.
-- ---------------------------------------------------------------------------
-- Bob said no to the party, which Carol still has. Now he can go.
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select public.respond_to_event(current_setting('test.party')::uuid, 'going');
reset role;
select pg_temp.the_change_ends();
select is(
  pg_temp.place('b', 'party') || ' / ' || pg_temp.place('c', 'party'),
  'in charge, going / in charge, pending',
  'an adult who said no and then says they are going is in charge again, beside whoever else is'
);
select is(pg_temp.told('a', 'event_charge_taken', 'party'), 1::bigint, 'and the person who wrote the event hears it');

-- Alice gave back the dentist, and nobody has taken it. She may be able to go.
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select public.respond_to_event(current_setting('test.dentist')::uuid, 'maybe');
reset role;
select pg_temp.the_change_ends();
select is(pg_temp.place('a', 'dentist'), 'in charge, maybe', 'saying "maybe" after a no takes the event back too');
select is(
  (select count(*) from public.notifications
   where type = 'event_needs_carer' and read_at is null
     and data ->> 'event_id' = current_setting('test.dentist')),
  0::bigint,
  'and the adults who had not looked yet are no longer asked'
);

-- Whoever is already in charge and changes between "going" and "maybe" stays as they are.
set local role authenticated;
select public.respond_to_event(current_setting('test.dentist')::uuid, 'going');
reset role;
select pg_temp.the_change_ends();
select is(pg_temp.place('a', 'dentist'), 'in charge, going', 'changing one''s answer while in charge changes only the answer');

-- Vera, who can only read, is given an event, says no, and then yes.
set local role authenticated;
select pg_temp.write_event('museum', 'Museum', array['f']);
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000f", "role": "authenticated"}';
select public.respond_to_event(current_setting('test.museum')::uuid, 'not_going');
select public.respond_to_event(current_setting('test.museum')::uuid, 'going');
reset role;
select pg_temp.the_change_ends();
select is(
  pg_temp.place('f', 'museum'), 'not in charge, going',
  'a read-only member does not put themselves in charge by answering'
);

-- Leo is in every one of these events, and was never in charge of any.
select is(
  (select count(*) from public.event_participants
   where user_id = '00000000-0000-0000-0000-00000000000e' and is_responsible),
  0::bigint,
  'a child in an event is never put in charge of it'
);

select * from finish();
rollback;
