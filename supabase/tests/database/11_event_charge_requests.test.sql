-- Asking an adult to look after an event: who is asked, and when.
--
--   Family A: alice (owner), bob (member), carol (admin), vera (viewer): adults
--             leo (member, child), gran (member, elder)
begin;
select plan(27);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.com', '{"display_name": "Alice"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.com', '{"display_name": "Bob"}'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@example.com', '{"display_name": "Carol"}'),
  ('00000000-0000-0000-0000-00000000000d', 'gran@example.com', '{"display_name": "Gran"}'),
  ('00000000-0000-0000-0000-00000000000e', 'leo.charge@example.com', '{"display_name": "Leo"}'),
  ('00000000-0000-0000-0000-00000000000f', 'vera.charge@example.com', '{"display_name": "Vera"}');

set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select set_config('test.family_a', public.create_family('Family A')::text, true);

reset role;
insert into public.family_members (family_id, user_id, role, kind) values
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000b', 'member', 'adult'),
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000c', 'admin', 'adult'),
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000d', 'member', 'elder'),
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000e', 'member', 'child'),
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000f', 'viewer', 'adult');
-- Setting the family up is not what is being tested.
delete from public.notifications;

-- How many times a person was told one kind of thing. Read as the database owner.
create function pg_temp.told(p_user text, p_type text)
returns bigint language sql as $$
  select count(*) from public.notifications
  where user_id = ('00000000-0000-0000-0000-00000000000' || p_user)::uuid and type = p_type;
$$;

-- In the app each change is its own transaction, with its own instant, and what waits
-- for the end of a change runs then. Here the whole file is one transaction, so the
-- end of each change is called by hand, and what was written is pushed into the past.
create function pg_temp.the_change_ends()
returns void language plpgsql as $$
begin
  set constraints all immediate;
  set constraints all deferred;
  update public.notifications set created_at = created_at - interval '1 minute';
end;
$$;

-- ---------------------------------------------------------------------------
-- Somebody puts another adult in charge.
-- ---------------------------------------------------------------------------
-- Alice writes Leo's pickup and gives it to Bob.
set local role authenticated;
select set_config('test.pickup', public.create_event(
  current_setting('test.family_a')::uuid, 'School pickup', null,
  now() + interval '2 days', now() + interval '2 days 1 hour', false, 'Europe/Madrid', 'School',
  array['00000000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-00000000000b']::uuid[],
  array['00000000-0000-0000-0000-00000000000b']::uuid[]
)::text, true);
reset role;
select pg_temp.the_change_ends();

select is(pg_temp.told('b', 'event_assigned'), 1::bigint, 'an adult given an event by somebody else is told so');
select is(pg_temp.told('b', 'event_added'), 0::bigint, 'and that is one piece of news, not two');
select is(
  (select data ->> 'title' || ' / ' || (data ->> 'actor_name') from public.notifications
   where user_id = '00000000-0000-0000-0000-00000000000b' and type = 'event_assigned'),
  'School pickup / Alice',
  'it says which event, and who gave it'
);
select is(
  (select attendance_status from public.event_participants
   where event_id = current_setting('test.pickup')::uuid
     and user_id = '00000000-0000-0000-0000-00000000000b'),
  'pending',
  'and the event waits for their answer'
);
select is(
  pg_temp.told('e', 'event_added') || '/' || pg_temp.told('e', 'event_assigned'),
  '1/0',
  'the child the event is for is told they are in it, and is asked nothing'
);
select is(
  (select count(*) from public.notifications where type = 'event_needs_carer'),
  0::bigint,
  'an event with someone in charge asks for nobody'
);
select is(
  (select count(*) from public.notifications where user_id = '00000000-0000-0000-0000-00000000000a'),
  0::bigint,
  'the person who wrote the event is told nothing about it'
);

-- Bob is not sure. What happens when he says no is in 12_decline_releases_charge.
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select public.respond_to_event(current_setting('test.pickup')::uuid, 'maybe');
reset role;
select pg_temp.the_change_ends();
select is(
  (select data ->> 'status' from public.notifications
   where user_id = '00000000-0000-0000-0000-00000000000a' and type = 'event_response'),
  'maybe',
  'the person who wrote the event is told what the adult answered'
);

-- ---------------------------------------------------------------------------
-- The event is left with nobody in charge.
-- ---------------------------------------------------------------------------
-- Alice writes Gran's visit to the doctor and leaves it open.
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select set_config('test.doctor', public.create_event(
  current_setting('test.family_a')::uuid, 'Doctor', null,
  now() + interval '5 days', now() + interval '5 days 1 hour', false, 'Europe/Madrid', null,
  array['00000000-0000-0000-0000-00000000000d']::uuid[], '{}'::uuid[]
)::text, true);
reset role;
select is(
  (select count(*) from public.notifications where type = 'event_needs_carer'),
  0::bigint,
  'nobody is asked before the change ends'
);
select pg_temp.the_change_ends();

select is(
  pg_temp.told('b', 'event_needs_carer') || '/' || pg_temp.told('c', 'event_needs_carer'),
  '1/1',
  'every adult who could take an event with nobody in charge is asked'
);
select is(pg_temp.told('a', 'event_needs_carer'), 0::bigint, 'the person who left it open is not');
select is(pg_temp.told('f', 'event_needs_carer'), 0::bigint, 'nor an adult whose role cannot take an event');
select is(
  pg_temp.told('d', 'event_needs_carer') + pg_temp.told('e', 'event_needs_carer'),
  0::bigint,
  'nor the children and elders of the family'
);
select is(pg_temp.told('d', 'event_added'), 1::bigint, 'the elder the event is for is told they are in it');

-- Bob takes it.
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
update public.notifications set read_at = now() where type = 'event_needs_carer';
select public.take_event_charge(current_setting('test.doctor')::uuid);
reset role;
select pg_temp.the_change_ends();
select is(pg_temp.told('a', 'event_charge_taken'), 1::bigint, 'the person who wrote it is told who took it');
select is(pg_temp.told('c', 'event_needs_carer'), 0::bigint, 'and whoever had not looked yet is no longer asked');
select is(pg_temp.told('b', 'event_needs_carer'), 1::bigint, 'what a person has already read stays with them');

-- Alice takes Bob off the pickup and puts nobody in his place.
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select public.update_event(
  current_setting('test.pickup')::uuid, 'School pickup', null,
  now() + interval '2 days', now() + interval '2 days 1 hour', false, 'Europe/Madrid', 'School',
  array['00000000-0000-0000-0000-00000000000e']::uuid[], '{}'::uuid[]
);
reset role;
select pg_temp.the_change_ends();
select is(
  (select count(*) from public.notifications
   where type = 'event_needs_carer' and data ->> 'event_id' = current_setting('test.pickup')),
  2::bigint,
  'an event that loses whoever was in charge asks the adults again'
);

-- Alice changes its title. It still has nobody.
set local role authenticated;
select public.update_event(
  current_setting('test.pickup')::uuid, 'Pickup at school', null,
  now() + interval '2 days', now() + interval '2 days 1 hour', false, 'Europe/Madrid', 'School',
  array['00000000-0000-0000-0000-00000000000e']::uuid[], '{}'::uuid[]
);
reset role;
select pg_temp.the_change_ends();
select is(
  (select count(*) from public.notifications
   where type = 'event_needs_carer' and data ->> 'event_id' = current_setting('test.pickup')),
  2::bigint,
  'but is not asked about again each time it is touched'
);

-- Alice moves the doctor's visit and gives it to Carol instead of Bob.
set local role authenticated;
select public.update_event(
  current_setting('test.doctor')::uuid, 'Doctor', null,
  now() + interval '6 days', now() + interval '6 days 1 hour', false, 'Europe/Madrid', null,
  array['00000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-00000000000c']::uuid[],
  array['00000000-0000-0000-0000-00000000000c']::uuid[]
);
reset role;
select pg_temp.the_change_ends();
select is(
  pg_temp.told('c', 'event_assigned') || '/' || pg_temp.told('c', 'event_changed'),
  '1/0',
  'an adult given an event while it moves is told once, that it is theirs'
);
select is(
  (select count(*) from public.notifications
   where type = 'event_needs_carer' and data ->> 'event_id' = current_setting('test.doctor')
     and read_at is null),
  0::bigint,
  'and an event that changes hands asks for nobody'
);

-- Gran writes something of her own, and chooses nobody.
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000d", "role": "authenticated"}';
select set_config('test.hairdresser', public.create_event(
  current_setting('test.family_a')::uuid, 'Hairdresser', null,
  now() + interval '7 days', now() + interval '7 days 1 hour', false, 'Europe/Madrid', null,
  array['00000000-0000-0000-0000-00000000000d']::uuid[], '{}'::uuid[]
)::text, true);
reset role;
select pg_temp.the_change_ends();
select is(
  (select count(*) from public.notifications
   where type = 'event_needs_carer' and data ->> 'event_id' = current_setting('test.hairdresser')),
  3::bigint,
  'an event an elder writes for themselves asks all the adults who could take it'
);

-- Something that already happened is written down afterwards.
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select set_config('test.past', public.create_event(
  current_setting('test.family_a')::uuid, 'Vaccine', null,
  now() - interval '3 days', now() - interval '3 days' + interval '1 hour', false, 'Europe/Madrid', null,
  array['00000000-0000-0000-0000-00000000000e']::uuid[], '{}'::uuid[]
)::text, true);
reset role;
select pg_temp.the_change_ends();
select is(
  (select count(*) from public.notifications
   where type = 'event_needs_carer' and data ->> 'event_id' = current_setting('test.past')),
  0::bigint,
  'an event that is over asks for nobody'
);

-- Bob prefers not to hear about events.
insert into public.notification_preferences (user_id, events)
values ('00000000-0000-0000-0000-00000000000b', false);
set local role authenticated;
select set_config('test.dentist', public.create_event(
  current_setting('test.family_a')::uuid, 'Dentist', null,
  now() + interval '8 days', now() + interval '8 days 1 hour', false, 'Europe/Madrid', null,
  array['00000000-0000-0000-0000-00000000000e']::uuid[], '{}'::uuid[]
)::text, true);
reset role;
select pg_temp.the_change_ends();
select is(
  (select array_agg(user_id order by user_id) from public.notifications
   where type = 'event_needs_carer' and data ->> 'event_id' = current_setting('test.dentist')),
  array['00000000-0000-0000-0000-00000000000c']::uuid[],
  'someone who turned news of events off is not asked'
);
delete from public.notification_preferences;

-- The person in charge leaves the family.
set local role authenticated;
select public.update_event(
  current_setting('test.dentist')::uuid, 'Dentist', null,
  now() + interval '8 days', now() + interval '8 days 1 hour', false, 'Europe/Madrid', null,
  array['00000000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-00000000000b']::uuid[],
  array['00000000-0000-0000-0000-00000000000b']::uuid[]
);
reset role;
select pg_temp.the_change_ends();
delete from public.notifications where type = 'event_needs_carer';
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select public.leave_family(current_setting('test.family_a')::uuid);
reset role;
select pg_temp.the_change_ends();
select is(
  (select array_agg(distinct user_id order by user_id) from public.notifications
   where type = 'event_needs_carer' and data ->> 'event_id' = current_setting('test.dentist')),
  array['00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c']::uuid[],
  'when whoever was in charge leaves the family, the adults who stay are asked'
);

-- Alice deletes an event nobody was in charge of.
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select lives_ok(
  $$ select public.delete_event(current_setting('test.hairdresser')::uuid) $$,
  'an event can be deleted while it waits for someone'
);
reset role;
select pg_temp.the_change_ends();

-- What the phone shows names the kind of news and never the event.
select is(
  private.push_text(private.push_topic('event_assigned'), 'es') || ' | ' ||
  private.push_text(private.push_topic('event_needs_carer'), 'es') || ' | ' ||
  private.push_text(private.push_topic('event_added'), 'es'),
  'Te han puesto a cargo de un evento. Confirma si puedes ir. | ' ||
  'Un evento de tu familia no tiene quien se encargue. ¿Puedes tú? | ' ||
  'Hay novedades en un evento en el que participas.',
  'the phone says what is being asked, without naming the event'
);

select * from finish();
rollback;
