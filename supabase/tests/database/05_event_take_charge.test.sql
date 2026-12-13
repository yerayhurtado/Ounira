-- Taking charge of an event in one step, exercised by five people across two families.
--
--   Family A: alice (owner), bob (admin), carol (member), dave (viewer)
--   Family B: erin (owner)
begin;
select plan(11);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.com', '{"display_name": "Alice"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.com', '{"display_name": "Bob"}'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@example.com', '{"display_name": "Carol"}'),
  ('00000000-0000-0000-0000-00000000000d', 'dave@example.com', '{"display_name": "Dave"}'),
  ('00000000-0000-0000-0000-00000000000e', 'erin@example.com', '{"display_name": "Erin"}');

set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select set_config('test.family_a', public.create_family('Family A')::text, true);
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000e", "role": "authenticated"}';
select set_config('test.family_b', public.create_family('Family B')::text, true);

reset role;
insert into public.family_members (family_id, user_id, role) values
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000b', 'admin'),
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000c', 'member'),
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000d', 'viewer');

-- Alice writes a pickup that includes Bob and Dave, with nobody responsible, and Bob
-- says he cannot come.
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select set_config('test.pickup', public.create_event(
  current_setting('test.family_a')::uuid,
  'School pickup', null,
  '2027-03-10 16:00+00', '2027-03-10 17:00+00', false, 'Europe/Madrid', null,
  array['00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000d']::uuid[],
  array[]::uuid[]
)::text, true);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select public.respond_to_event(current_setting('test.pickup')::uuid, 'not_going');

-- ---------------------------------------------------------------------------
-- Someone who was not taking part
-- ---------------------------------------------------------------------------
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated"}';
select lives_ok(
  $$ select public.take_event_charge(current_setting('test.pickup')::uuid) $$,
  'a member can take charge of an event they were not part of'
);
select results_eq(
  $$ select is_responsible, attendance_status, responded_at is not null
     from public.event_participants
     where event_id = current_setting('test.pickup')::uuid
       and user_id = '00000000-0000-0000-0000-00000000000c' $$,
  $$ values (true, 'going', true) $$,
  'they join the event as responsible, and as going'
);
select results_eq(
  $$ select user_id, is_responsible, attendance_status
     from public.event_participants
     where event_id = current_setting('test.pickup')::uuid
       and user_id <> '00000000-0000-0000-0000-00000000000c'
     order by user_id $$,
  $$ values
       ('00000000-0000-0000-0000-00000000000b'::uuid, false, 'not_going'),
       ('00000000-0000-0000-0000-00000000000d'::uuid, false, 'pending') $$,
  'nobody else''s participation or answer changes'
);

-- ---------------------------------------------------------------------------
-- Someone already taking part
-- ---------------------------------------------------------------------------
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select lives_ok(
  $$ select public.take_event_charge(current_setting('test.pickup')::uuid) $$,
  'a participant who had said no can take charge after all'
);
select results_eq(
  $$ select is_responsible, attendance_status
     from public.event_participants
     where event_id = current_setting('test.pickup')::uuid
       and user_id = '00000000-0000-0000-0000-00000000000b' $$,
  $$ values (true, 'going') $$,
  'their answer becomes going and they are responsible'
);
select is(
  (select count(*)::int from public.event_participants
   where event_id = current_setting('test.pickup')::uuid and is_responsible),
  2,
  'the person who took charge before stays in charge too'
);
select lives_ok(
  $$ select public.take_event_charge(current_setting('test.pickup')::uuid) $$,
  'taking charge twice changes nothing and is not an error'
);

-- ---------------------------------------------------------------------------
-- Who cannot
-- ---------------------------------------------------------------------------
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000d", "role": "authenticated"}';
select throws_ok(
  $$ select public.take_event_charge(current_setting('test.pickup')::uuid) $$,
  '42501', 'not_authorized',
  'a read-only member cannot take charge, even of an event they are part of'
);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000e", "role": "authenticated"}';
select throws_ok(
  $$ select public.take_event_charge(current_setting('test.pickup')::uuid) $$,
  '42501', 'not_authorized',
  'someone from another family cannot take charge'
);
select throws_ok(
  $$ select public.take_event_charge('00000000-0000-0000-0000-0000000000ff') $$,
  '42501', 'not_authorized',
  'an event that does not exist looks the same as one out of reach'
);

reset role;
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok(
  $$ select public.take_event_charge(current_setting('test.pickup')::uuid) $$,
  '42501', null,
  'a signed-out caller cannot take charge'
);

select * from finish();
rollback;
