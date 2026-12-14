-- What a family looks after, shared custody, and who hears about a child's medication.
--
--   Family A: alice (owner), bob (member): adults    vic (viewer): adult who only reads
--             leo (member): child    gran (member): elder
--   Family B: zoe (owner): adult
begin;
select plan(27);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a2', 'alice.cus@example.com', '{"display_name": "Alice"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'bob.cus@example.com', '{"display_name": "Bob"}'),
  ('00000000-0000-0000-0000-0000000000c2', 'vic.cus@example.com', '{"display_name": "Vic"}'),
  ('00000000-0000-0000-0000-0000000000d2', 'gran.cus@example.com', '{"display_name": "Gran"}'),
  ('00000000-0000-0000-0000-0000000000e2', 'leo.cus@example.com', '{"display_name": "Leo"}'),
  ('00000000-0000-0000-0000-0000000000f2', 'zoe.cus@example.com', '{"display_name": "Zoe"}');

create function pg_temp.uid(p_user text)
returns uuid language sql immutable as $$
  select ('00000000-0000-0000-0000-0000000000' || p_user || '2')::uuid;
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

create function pg_temp.told(p_user text, p_type text)
returns bigint language sql as $$
  select count(*) from public.notifications
  where user_id = pg_temp.uid(p_user) and type = p_type;
$$;

-- A week that starts today, by the clock of UTC: alice has the children today and
-- every other day, bob the days in between.
create function pg_temp.alternate()
returns uuid[] language sql as $$
  select array[
    pg_temp.uid('a'), pg_temp.uid('b'), pg_temp.uid('a'), pg_temp.uid('b'),
    pg_temp.uid('a'), pg_temp.uid('b'), pg_temp.uid('a')
  ];
$$;

-- ---------------------------------------------------------------------------
-- What the family looks after
-- ---------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('a');
select set_config(
  'test.family', public.create_family('Family A', array['elders', 'children', 'children'])::text, true
);
select pg_temp.as_user('f');
select set_config('test.other', public.create_family('Family B')::text, true);
select throws_ok(
  $$ select public.create_family('Family C', array['pets']) $$,
  '23514', null, 'a family looks after children, elders, or shares custody, and nothing else'
);
reset role;
select is(
  (select cares_for from public.families where id = current_setting('test.family')::uuid),
  array['children', 'elders'], 'a family says who it looks after when it is created'
);
select is(
  (select cares_for from public.families where id = current_setting('test.other')::uuid),
  '{}'::text[], 'or says nothing'
);

insert into public.family_members (family_id, user_id, role, kind) values
  (current_setting('test.family')::uuid, pg_temp.uid('b'), 'member', 'adult'),
  (current_setting('test.family')::uuid, pg_temp.uid('c'), 'viewer', 'adult'),
  (current_setting('test.family')::uuid, pg_temp.uid('d'), 'member', 'elder'),
  (current_setting('test.family')::uuid, pg_temp.uid('e'), 'member', 'child');
-- Whatever a local database already holds is set aside until the rollback.
delete from public.notifications;
delete from public.medication_intakes;
delete from public.medications;

set local role authenticated;
select pg_temp.as_user('b');
select throws_ok(
  $$ select public.save_custody(current_setting('test.family')::uuid,
       (now() at time zone 'UTC')::date, 1, pg_temp.alternate(), 'UTC') $$,
  'P0001', 'custody_not_shared', 'custody is not written down in a family that does not share it'
);
update public.families set cares_for = array['children', 'shared_custody']
where id = current_setting('test.family')::uuid;
reset role;
select is(
  (select cares_for from public.families where id = current_setting('test.family')::uuid),
  array['children', 'elders'], 'someone who does not manage the family does not change it'
);
set local role authenticated;
select pg_temp.as_user('a');
update public.families set cares_for = array['children', 'elders', 'shared_custody']
where id = current_setting('test.family')::uuid;
reset role;
select ok(
  (select 'shared_custody' = any (cares_for) from public.families
   where id = current_setting('test.family')::uuid),
  'whoever manages the family does'
);

-- ---------------------------------------------------------------------------
-- Writing custody down
-- ---------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('c');
select throws_ok(
  $$ select public.save_custody(current_setting('test.family')::uuid,
       (now() at time zone 'UTC')::date, 1, pg_temp.alternate(), 'UTC') $$,
  '42501', null, 'an adult who only reads does not write custody'
);
select pg_temp.as_user('e');
select throws_ok(
  $$ select public.save_custody(current_setting('test.family')::uuid,
       (now() at time zone 'UTC')::date, 1, pg_temp.alternate(), 'UTC') $$,
  '42501', null, 'nor does a child'
);
select pg_temp.as_user('f');
select throws_ok(
  $$ select public.save_custody(current_setting('test.family')::uuid,
       (now() at time zone 'UTC')::date, 1, pg_temp.alternate(), 'UTC') $$,
  '42501', null, 'nor an adult of another family'
);
select pg_temp.as_user('b');
select throws_ok(
  $$ select public.save_custody(current_setting('test.family')::uuid,
       (now() at time zone 'UTC')::date, 2, pg_temp.alternate(), 'UTC') $$,
  'P0001', 'invalid_custody', 'every day of the cycle is said'
);
select throws_ok(
  $$ select public.save_custody(current_setting('test.family')::uuid,
       (now() at time zone 'UTC')::date, 1,
       array_replace(pg_temp.alternate(), pg_temp.uid('b'), pg_temp.uid('d')), 'UTC') $$,
  'P0001', 'invalid_custody', 'and only an adult of the family has the children'
);
select lives_ok(
  $$ select public.save_custody(current_setting('test.family')::uuid,
       (now() at time zone 'UTC')::date, 1, pg_temp.alternate(), 'UTC') $$,
  'an adult of the family writes custody down'
);
reset role;
select is(
  pg_temp.told('a', 'custody_changed') || '/' || pg_temp.told('b', 'custody_changed') || '/' ||
  pg_temp.told('e', 'custody_changed') || '/' ||
  (select data ->> 'actor_name' from public.notifications
   where user_id = pg_temp.uid('a') and type = 'custody_changed'),
  '1/0/0/Bob', 'the other adults are told who changed it'
);
select is(
  (select updated_by from public.custody_schedules
   where family_id = current_setting('test.family')::uuid),
  pg_temp.uid('b'), 'and it says who wrote it last'
);

-- Who reads it.
set local role authenticated;
select pg_temp.as_user('c');
select is(
  (select count(*) from public.custody_schedules), 1::bigint, 'the adults of the family read it'
);
select pg_temp.as_user('e');
select is((select count(*) from public.custody_schedules), 0::bigint, 'a child does not');
select pg_temp.as_user('f');
select is((select count(*) from public.custody_schedules), 0::bigint, 'nor another family');
reset role;

-- ---------------------------------------------------------------------------
-- Who has the children
-- ---------------------------------------------------------------------------
select is(
  array[
    private.custodian(current_setting('test.family')::uuid, now()),
    private.custodian(current_setting('test.family')::uuid, now() + interval '1 day'),
    private.custodian(current_setting('test.family')::uuid, now() + interval '7 days'),
    private.custodian(current_setting('test.family')::uuid, now() - interval '6 days')
  ],
  array[pg_temp.uid('a'), pg_temp.uid('b'), pg_temp.uid('a'), pg_temp.uid('b')],
  'the pattern says who has the children on a day, and repeats in both directions'
);
select is(
  private.custodian(current_setting('test.other')::uuid, now()), null,
  'a family with no custody written down has nobody'
);

-- ---------------------------------------------------------------------------
-- A child's medication is the news of whoever has the children that day
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '', true);
insert into public.medications (family_id, user_id, name, dose, times)
values
  (current_setting('test.family')::uuid, pg_temp.uid('e'), 'Syrup', '5 ml', array['09:00'::time]),
  (current_setting('test.family')::uuid, pg_temp.uid('d'), 'Sintrom', '1 pill', array['09:00'::time]);
delete from public.medication_intakes;
insert into public.medication_intakes (family_id, user_id, due_at, items)
values (current_setting('test.family')::uuid, pg_temp.uid('e'),
        date_trunc('minute', now()) - interval '1 minute',
        '[{"id": "x", "name": "Syrup", "dose": "5 ml"}]');
select private.tend_medication();
select is(
  pg_temp.told('a', 'intake_due_child') || '/' || pg_temp.told('b', 'intake_due_child') || '/' ||
  pg_temp.told('c', 'intake_due_child'),
  '1/0/0', 'only whoever has the children today is told it is time'
);

-- An elder's medication is not about custody.
set local role authenticated;
select pg_temp.as_user('d');
select public.set_medication_stock(
  (select id from public.medications where user_id = pg_temp.uid('d')), true);
reset role;
select set_config('request.jwt.claims', '', true);
select is(
  pg_temp.told('a', 'medication_ran_out') || '/' || pg_temp.told('b', 'medication_ran_out'),
  '1/1', 'what there is to know about an elder is still for every adult'
);

-- A day with nobody written down.
update public.custody_schedules
set days = array_replace(days, pg_temp.uid('a'), null)
where family_id = current_setting('test.family')::uuid;
select is(
  private.custodian(current_setting('test.family')::uuid, now()), null,
  'a day can be left with nobody written down'
);
delete from public.notifications;
insert into public.medication_intakes (family_id, user_id, due_at, items)
values (current_setting('test.family')::uuid, pg_temp.uid('e'),
        date_trunc('minute', now()) - interval '2 minutes',
        '[{"id": "x", "name": "Syrup", "dose": "5 ml"}]');
select private.tend_medication();
select is(
  pg_temp.told('a', 'intake_due_child') || '/' || pg_temp.told('b', 'intake_due_child'),
  '1/1', 'and then every adult is told, as in any family'
);

-- ---------------------------------------------------------------------------
-- When things change
-- ---------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('a');
select public.remove_family_member(current_setting('test.family')::uuid, pg_temp.uid('b'));
reset role;
select is(
  (select array_position(days, pg_temp.uid('b')) from public.custody_schedules
   where family_id = current_setting('test.family')::uuid),
  null, 'an adult who leaves the family no longer has the children on any day'
);

select set_config('request.jwt.claims', '', true);
update public.custody_schedules
set days = array_fill(pg_temp.uid('a'), array[7])
where family_id = current_setting('test.family')::uuid;
select is(
  private.custodian(current_setting('test.family')::uuid, now()), pg_temp.uid('a'),
  'custody holds while the family shares it'
);
update public.families set cares_for = array['children']
where id = current_setting('test.family')::uuid;
select is(
  private.custodian(current_setting('test.family')::uuid, now()), null,
  'and stops counting once it says it no longer does'
);
update public.families set cares_for = array['children', 'shared_custody']
where id = current_setting('test.family')::uuid;
update public.family_members set kind = 'elder'
where family_id = current_setting('test.family')::uuid and user_id = pg_temp.uid('c');
select is(
  (select count(*) from public.custody_schedules
   where family_id = current_setting('test.family')::uuid and pg_temp.uid('a') = all (days)),
  1::bigint, 'someone else changing kind leaves the pattern alone'
);

select * from finish();
rollback;
