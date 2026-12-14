-- Deleting a family: who may, that it has to be meant, and that nothing is left.
--
--   Family A: alice (owner), bob (admin): adults    leo (member): child    gran (member): elder
--   Family B: alice (owner), zoe (member): adults
begin;
select plan(17);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a4', 'alice.del@example.com', '{"display_name": "Alice"}'),
  ('00000000-0000-0000-0000-0000000000b4', 'bob.del@example.com', '{"display_name": "Bob"}'),
  ('00000000-0000-0000-0000-0000000000d4', 'gran.del@example.com', '{"display_name": "Gran"}'),
  ('00000000-0000-0000-0000-0000000000e4', 'leo.del@example.com', '{"display_name": "Leo"}'),
  ('00000000-0000-0000-0000-0000000000f4', 'zoe.del@example.com', '{"display_name": "Zoe"}');

create function pg_temp.uid(p_user text)
returns uuid language sql immutable as $$
  select ('00000000-0000-0000-0000-0000000000' || p_user || '4')::uuid;
$$;

create function pg_temp.as_user(p_user text)
returns void language plpgsql as $$
begin
  perform set_config(
    'request.jwt.claims',
    format('{"sub": "%s", "role": "authenticated"}', pg_temp.uid(p_user)),
    true
  );
end;
$$;

create function pg_temp.family()
returns uuid language sql as $$
  select current_setting('test.family')::uuid;
$$;

create function pg_temp.told(p_user text, p_type text)
returns bigint language sql as $$
  select count(*) from public.notifications
  where user_id = pg_temp.uid(p_user) and type = p_type;
$$;

set local role authenticated;
select pg_temp.as_user('a');
select set_config(
  'test.family',
  public.create_family('Casa Vila', array['children', 'elders', 'shared_custody'])::text, true
);
select set_config('test.other', public.create_family('Family B')::text, true);
reset role;

insert into public.family_members (family_id, user_id, role, kind) values
  (pg_temp.family(), pg_temp.uid('b'), 'admin', 'adult'),
  (pg_temp.family(), pg_temp.uid('d'), 'member', 'elder'),
  (pg_temp.family(), pg_temp.uid('e'), 'member', 'child'),
  (current_setting('test.other')::uuid, pg_temp.uid('f'), 'member', 'adult');

-- The family holds a little of everything.
set local role authenticated;
select pg_temp.as_user('a');
select public.save_custody(
  pg_temp.family(), (now() at time zone 'UTC')::date, 1,
  array_fill(pg_temp.uid('a'), array[7]), 'UTC'
);
select public.save_event_series(
  null, pg_temp.family(), 'School pickup', null, null, false, '10:00', 30, 'UTC', 1,
  '{0,1,2,3,4,5,6}', (now() at time zone 'UTC')::date + 1, null,
  array[pg_temp.uid('e')], '{}', 'custody'
);
select public.create_event(
  pg_temp.family(), 'Doctor', null, now() + interval '2 days', now() + interval '2 days 1 hour',
  false, 'UTC', null, array[pg_temp.uid('d'), pg_temp.uid('b')], array[pg_temp.uid('b')]
);
select public.save_medication(
  null, pg_temp.family(), pg_temp.uid('d'), 'Sintrom', '1 pill', array['09:00'::time],
  '{0,1,2,3,4,5,6}', 'UTC'
);
select public.create_event(
  current_setting('test.other')::uuid, 'Dinner', null, now() + interval '3 days',
  now() + interval '3 days 1 hour', false, 'UTC', null, '{}', array[pg_temp.uid('a')]
);
reset role;
insert into public.location_shares (family_id, user_id)
values (pg_temp.family(), pg_temp.uid('e'));
set constraints all immediate;
set constraints all deferred;
delete from public.notifications;

-- ---------------------------------------------------------------------------
-- Who may, and that it has to be meant
-- ---------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('b');
select throws_ok(
  $$ select public.delete_family(pg_temp.family(), 'Casa Vila') $$,
  '42501', null, 'an admin does not delete the family'
);
select pg_temp.as_user('e');
select throws_ok(
  $$ select public.delete_family(pg_temp.family(), 'Casa Vila') $$,
  '42501', null, 'nor a child'
);
select pg_temp.as_user('f');
select throws_ok(
  $$ select public.delete_family(pg_temp.family(), 'Casa Vila') $$,
  '42501', null, 'nor someone who is not in it'
);
select throws_ok(
  $$ delete from public.families where id = pg_temp.family() $$,
  '42501', null, 'and nobody deletes it by hand'
);
select pg_temp.as_user('a');
select throws_ok(
  $$ select public.delete_family(pg_temp.family(), 'Family B') $$,
  'P0001', 'family_name_mismatch', 'the owner has to write the name of the family'
);
select throws_ok(
  $$ select public.delete_family(pg_temp.family(), null) $$,
  'P0001', 'family_name_mismatch', 'and cannot leave it out'
);
select lives_ok(
  $$ select public.delete_family(pg_temp.family(), '  casa vila ') $$,
  'the owner deletes the family by writing its name, whatever the capitals'
);
reset role;
set constraints all immediate;
set constraints all deferred;

-- ---------------------------------------------------------------------------
-- Nothing is left
-- ---------------------------------------------------------------------------
select is(
  (select count(*) from public.families where id = pg_temp.family()), 0::bigint,
  'the family is gone'
);
select is(
  (select count(*) from public.family_members where family_id = pg_temp.family()), 0::bigint,
  'with every membership'
);
select is(
  (select count(*) from public.events where family_id = pg_temp.family())
    + (select count(*) from public.event_series where family_id = pg_temp.family())
    + (select count(*) from public.custody_schedules where family_id = pg_temp.family()),
  0::bigint, 'its events, the ones that repeated and its custody'
);
select is(
  (select count(*) from public.medications where family_id = pg_temp.family())
    + (select count(*) from public.medication_intakes where family_id = pg_temp.family())
    + (select count(*) from public.daily_check_ins where family_id = pg_temp.family()),
  0::bigint, 'its medicines and how its elders were'
);
select is(
  (select count(*) from public.location_shares where family_id = pg_temp.family()), 0::bigint,
  'and where its children and elders were'
);
select is(
  (select count(*) from auth.users where id in (pg_temp.uid('b'), pg_temp.uid('e'), pg_temp.uid('d'))),
  3::bigint, 'the people keep their accounts'
);
select is(
  (select count(*) from public.events where family_id = current_setting('test.other')::uuid)
    || '/' ||
  (select count(*) from public.family_members
   where family_id = current_setting('test.other')::uuid),
  '1/2', 'and another family of the same owner is not touched'
);

-- ---------------------------------------------------------------------------
-- The others are told, once
-- ---------------------------------------------------------------------------
select is(
  pg_temp.told('b', 'family_deleted') || '/' || pg_temp.told('d', 'family_deleted') || '/' ||
  pg_temp.told('e', 'family_deleted') || '/' || pg_temp.told('a', 'family_deleted') || '/' ||
  pg_temp.told('f', 'family_deleted'),
  '1/1/1/0/0', 'everyone who was in it is told, and nobody else'
);
select is(
  (select data ->> 'family_name' || ' by ' || (data ->> 'actor_name') || ' in ' ||
          coalesce(family_id::text, 'no family')
   from public.notifications where user_id = pg_temp.uid('b')),
  'Casa Vila by Alice in no family', 'which family it was and who deleted it'
);
select is(
  (select count(*) from public.notifications where type <> 'family_deleted'), 0::bigint,
  'and nothing is said of each event that went with it'
);

select * from finish();
rollback;
