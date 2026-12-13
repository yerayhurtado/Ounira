-- Events, participants and attendance, exercised by five people across two families.
--
--   Family A: alice (owner), bob (admin), carol (member), dave (viewer)
--   Family B: erin (owner), carol (member)   <- carol belongs to both
begin;
select plan(51);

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
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000d', 'viewer'),
  (current_setting('test.family_b')::uuid, '00000000-0000-0000-0000-00000000000c', 'member');

-- ---------------------------------------------------------------------------
-- Creating events
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated"}';

-- Carol, a member, writes a pickup for Bob and Dave, with Bob responsible.
select set_config('test.pickup', public.create_event(
  current_setting('test.family_a')::uuid,
  '  School pickup  ', '   ',
  '2027-03-10 16:00+00', '2027-03-10 17:00+00', false, 'Europe/Madrid', ' Main gate ',
  array['00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000d']::uuid[],
  array['00000000-0000-0000-0000-00000000000b']::uuid[]
)::text, true);

select results_eq(
  $$ select title, description, location_label, created_by
     from public.events where id = current_setting('test.pickup')::uuid $$,
  $$ values ('School pickup', null::text, 'Main gate', '00000000-0000-0000-0000-00000000000c'::uuid) $$,
  'a member can create an event; text is trimmed and blank optional text becomes null'
);
select results_eq(
  $$ select user_id, is_responsible, attendance_status
     from public.event_participants
     where event_id = current_setting('test.pickup')::uuid order by user_id $$,
  $$ values
       ('00000000-0000-0000-0000-00000000000b'::uuid, true, 'pending'),
       ('00000000-0000-0000-0000-00000000000d'::uuid, false, 'pending') $$,
  'participants start as pending and the responsible person is marked'
);

-- Someone named only as responsible still takes part.
select set_config('test.visit', public.create_event(
  current_setting('test.family_a')::uuid,
  'Visit to grandma', 'Bring the photos.',
  '2027-03-12 00:00+00', '2027-03-13 00:00+00', true, null, null,
  null,
  array['00000000-0000-0000-0000-00000000000a']::uuid[]
)::text, true);

select results_eq(
  $$ select user_id, is_responsible from public.event_participants
     where event_id = current_setting('test.visit')::uuid $$,
  $$ values ('00000000-0000-0000-0000-00000000000a'::uuid, true) $$,
  'a person named as responsible becomes a participant'
);

select throws_ok(
  $$ select public.create_event(current_setting('test.family_a')::uuid, 'With an outsider', null,
       '2027-03-10 16:00+00', '2027-03-10 17:00+00', false, null, null,
       array['00000000-0000-0000-0000-00000000000e']::uuid[], null) $$,
  'P0001', 'invalid_participants',
  'someone from another family cannot be added to an event'
);
select is_empty(
  $$ select 1 from public.events where title = 'With an outsider' $$,
  'an event with an invalid participant is not created at all'
);
select throws_ok(
  $$ select public.create_event(current_setting('test.family_a')::uuid, '   ', null,
       '2027-03-10 16:00+00', '2027-03-10 17:00+00', false, null, null, null, null) $$,
  '23514', null,
  'a blank title is rejected by the database'
);
select throws_ok(
  $$ select public.create_event(current_setting('test.family_a')::uuid, 'Backwards', null,
       '2027-03-10 17:00+00', '2027-03-10 16:00+00', false, null, null, null, null) $$,
  '23514', null,
  'an event cannot end before it starts'
);
select throws_ok(
  $$ select public.create_event(current_setting('test.family_a')::uuid, 'Half a day', null,
       '2027-03-10 09:30+00', '2027-03-11 00:00+00', true, null, null, null, null) $$,
  '23514', null,
  'an all-day event must cover whole days'
);
select throws_ok(
  $$ select public.create_event(current_setting('test.family_a')::uuid, 'Endless', null,
       '2027-03-10 16:00+00', '2029-03-10 16:00+00', false, null, null, null, null) $$,
  '23514', null,
  'an event cannot last longer than a year'
);

-- Carol also writes one in her other family.
select set_config('test.dinner', public.create_event(
  current_setting('test.family_b')::uuid,
  'Dinner', null, '2027-03-10 20:00+00', '2027-03-10 22:00+00', false, null, null,
  array['00000000-0000-0000-0000-00000000000e']::uuid[], null
)::text, true);

select throws_ok(
  $$ insert into public.events (family_id, title, starts_at, ends_at)
     values (current_setting('test.family_a')::uuid, 'Sneaky', now(), now() + interval '1 hour') $$,
  '42501', null,
  'events cannot be inserted directly, only through create_event'
);
select throws_ok(
  $$ update public.events set title = 'Changed' where id = current_setting('test.pickup')::uuid $$,
  '42501', null,
  'events cannot be updated directly'
);
select throws_ok(
  $$ delete from public.events where id = current_setting('test.pickup')::uuid $$,
  '42501', null,
  'events cannot be deleted directly'
);
select throws_ok(
  $$ insert into public.event_participants (event_id, user_id)
     values (current_setting('test.pickup')::uuid, '00000000-0000-0000-0000-00000000000c') $$,
  '42501', null,
  'participants cannot be inserted directly'
);

-- ---------------------------------------------------------------------------
-- Who can see what
-- ---------------------------------------------------------------------------
select is(
  (select count(*) from public.events),
  3::bigint,
  'a person in two families can read the events of both'
);
select is(
  (select count(*) from public.events where family_id = current_setting('test.family_a')::uuid),
  2::bigint,
  'each event stays tied to its own family'
);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000d", "role": "authenticated"}';
select is(
  (select count(*) from public.events),
  2::bigint,
  'a viewer can read every event of their family, including ones they are not part of'
);
select is(
  (select count(*) from public.event_participants),
  3::bigint,
  'a viewer can read who takes part in their family''s events'
);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000e", "role": "authenticated"}';
select is_empty(
  $$ select 1 from public.events where family_id = current_setting('test.family_a')::uuid $$,
  'an outsider cannot read another family''s events'
);
select is_empty(
  $$ select 1 from public.event_participants
     where event_id = current_setting('test.pickup')::uuid $$,
  'an outsider cannot read who takes part in another family''s event'
);
select is(
  (select count(*) from public.events),
  1::bigint,
  'an outsider only sees the events of their own family'
);

-- ---------------------------------------------------------------------------
-- Who can write
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ select public.create_event(current_setting('test.family_a')::uuid, 'From outside', null,
       '2027-03-10 16:00+00', '2027-03-10 17:00+00', false, null, null, null, null) $$,
  '42501', null,
  'an outsider cannot create an event in a family'
);
select throws_ok(
  $$ select public.update_event(current_setting('test.pickup')::uuid, 'Hijacked', null,
       '2027-03-10 16:00+00', '2027-03-10 17:00+00', false, null, null, null, null) $$,
  '42501', null,
  'an outsider cannot edit another family''s event'
);
select throws_ok(
  $$ select public.delete_event(current_setting('test.pickup')::uuid) $$,
  '42501', null,
  'an outsider cannot delete another family''s event'
);
select throws_ok(
  $$ select public.respond_to_event(current_setting('test.pickup')::uuid, 'going') $$,
  '42501', null,
  'an outsider cannot answer for an event of another family'
);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000d", "role": "authenticated"}';
select throws_ok(
  $$ select public.create_event(current_setting('test.family_a')::uuid, 'By a viewer', null,
       '2027-03-10 16:00+00', '2027-03-10 17:00+00', false, null, null, null, null) $$,
  '42501', null,
  'a viewer cannot create an event'
);
select throws_ok(
  $$ select public.update_event(current_setting('test.pickup')::uuid, 'By a viewer', null,
       '2027-03-10 16:00+00', '2027-03-10 17:00+00', false, null, null, null, null) $$,
  '42501', null,
  'a viewer cannot edit an event'
);
select throws_ok(
  $$ select public.delete_event(current_setting('test.pickup')::uuid) $$,
  '42501', null,
  'a viewer cannot delete an event'
);
select throws_ok(
  $$ update public.event_participants set is_responsible = true
     where event_id = current_setting('test.pickup')::uuid
       and user_id = '00000000-0000-0000-0000-00000000000d' $$,
  '42501', null,
  'a participant cannot change their own row directly'
);

-- ---------------------------------------------------------------------------
-- Attendance
-- ---------------------------------------------------------------------------
select lives_ok(
  $$ select public.respond_to_event(current_setting('test.pickup')::uuid, 'maybe') $$,
  'a viewer who takes part can answer their own attendance'
);
select throws_ok(
  $$ select public.respond_to_event(current_setting('test.visit')::uuid, 'going') $$,
  '42501', null,
  'someone who does not take part cannot answer'
);
select throws_ok(
  $$ select public.respond_to_event(current_setting('test.pickup')::uuid, 'definitely') $$,
  'P0001', 'invalid_attendance_status',
  'an unknown answer is rejected'
);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select lives_ok(
  $$ select public.respond_to_event(current_setting('test.pickup')::uuid, 'going') $$,
  'a participant can say they are going'
);
select results_eq(
  $$ select user_id, attendance_status, responded_at is not null
     from public.event_participants
     where event_id = current_setting('test.pickup')::uuid order by user_id $$,
  $$ values
       ('00000000-0000-0000-0000-00000000000b'::uuid, 'going', true),
       ('00000000-0000-0000-0000-00000000000d'::uuid, 'maybe', true) $$,
  'each answer is stored for the person who gave it, with the time'
);

-- ---------------------------------------------------------------------------
-- Editing: any owner, admin or member can edit any event of the family
-- ---------------------------------------------------------------------------
-- Bob, an admin, edits Carol's event without touching its time.
select lives_ok(
  $$ select public.update_event(current_setting('test.pickup')::uuid, 'Pickup at school', 'Bring a coat.',
       '2027-03-10 16:00+00', '2027-03-10 17:00+00', false, 'Europe/Madrid', null,
       array['00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000c']::uuid[],
       array['00000000-0000-0000-0000-00000000000c']::uuid[]) $$,
  'an admin can edit an event written by someone else'
);
select results_eq(
  $$ select title, description, location_label, created_by
     from public.events where id = current_setting('test.pickup')::uuid $$,
  $$ values ('Pickup at school', 'Bring a coat.', null::text, '00000000-0000-0000-0000-00000000000c'::uuid) $$,
  'the edit is stored and the event keeps its original author'
);
select results_eq(
  $$ select user_id, is_responsible, attendance_status
     from public.event_participants
     where event_id = current_setting('test.pickup')::uuid order by user_id $$,
  $$ values
       ('00000000-0000-0000-0000-00000000000b'::uuid, false, 'going'),
       ('00000000-0000-0000-0000-00000000000c'::uuid, true, 'pending') $$,
  'people who stay keep their answer, people removed are gone, new people start as pending'
);

-- Alice, the owner, moves it an hour later.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select lives_ok(
  $$ select public.update_event(current_setting('test.pickup')::uuid, 'Pickup at school', 'Bring a coat.',
       '2027-03-10 17:00+00', '2027-03-10 18:00+00', false, 'Europe/Madrid', null,
       array['00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000c']::uuid[],
       array['00000000-0000-0000-0000-00000000000c']::uuid[]) $$,
  'the owner can edit an event written by someone else'
);
select results_eq(
  $$ select attendance_status, responded_at is null
     from public.event_participants
     where event_id = current_setting('test.pickup')::uuid
       and user_id = '00000000-0000-0000-0000-00000000000b' $$,
  $$ values ('pending', true) $$,
  'changing the time of an event asks everyone to answer again'
);
select throws_ok(
  $$ select public.update_event(current_setting('test.pickup')::uuid, 'Pickup at school', null,
       '2027-03-10 17:00+00', '2027-03-10 18:00+00', false, null, null,
       array['00000000-0000-0000-0000-00000000000e']::uuid[], null) $$,
  'P0001', 'invalid_participants',
  'an edit cannot add someone from another family'
);
select throws_ok(
  $$ select public.update_event(gen_random_uuid(), 'Nothing', null,
       '2027-03-10 17:00+00', '2027-03-10 18:00+00', false, null, null, null, null) $$,
  '42501', null,
  'editing an event that does not exist looks the same as not being allowed'
);
select throws_ok(
  $$ select public.update_event(current_setting('test.dinner')::uuid, 'Not mine', null,
       '2027-03-10 20:00+00', '2027-03-10 22:00+00', false, null, null, null, null) $$,
  '42501', null,
  'being an owner in one family gives no rights over another family''s events'
);

-- ---------------------------------------------------------------------------
-- Leaving or being removed from the family
-- ---------------------------------------------------------------------------
select lives_ok(
  $$ select public.remove_family_member(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000b') $$,
  'the owner removes Bob from the family'
);
select is_empty(
  $$ select 1 from public.event_participants as ep
     join public.events as e on e.id = ep.event_id
     where e.family_id = current_setting('test.family_a')::uuid
       and ep.user_id = '00000000-0000-0000-0000-00000000000b' $$,
  'a person removed from a family no longer takes part in its events'
);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated"}';
select lives_ok(
  $$ select public.leave_family(current_setting('test.family_a')::uuid) $$,
  'Carol leaves family A'
);
select is(
  (select count(*) from public.events),
  1::bigint,
  'after leaving, a person only sees the events of the family they are still in'
);
select throws_ok(
  $$ select public.update_event(current_setting('test.pickup')::uuid, 'Still mine?', null,
       '2027-03-10 17:00+00', '2027-03-10 18:00+00', false, null, null, null, null) $$,
  '42501', null,
  'having written an event gives no rights over it after leaving the family'
);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select results_eq(
  $$ select title, (select count(*) from public.event_participants as ep where ep.event_id = e.id)
     from public.events as e where e.id = current_setting('test.pickup')::uuid $$,
  $$ values ('Pickup at school', 0::bigint) $$,
  'the event stays in the family when its author leaves, without the people who left'
);

-- ---------------------------------------------------------------------------
-- Deleting
-- ---------------------------------------------------------------------------
select lives_ok(
  $$ select public.delete_event(current_setting('test.pickup')::uuid) $$,
  'the owner can delete an event written by someone else'
);
select is_empty(
  $$ select 1 from public.events where id = current_setting('test.pickup')::uuid $$,
  'a deleted event is gone'
);

-- ---------------------------------------------------------------------------
-- Signed-out callers
-- ---------------------------------------------------------------------------
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok(
  $$ select 1 from public.events $$,
  '42501', null,
  'a signed-out caller cannot read events'
);
select throws_ok(
  $$ select public.respond_to_event(current_setting('test.visit')::uuid, 'going') $$,
  '42501', null,
  'a signed-out caller cannot call the event functions'
);

select * from finish();
rollback;
