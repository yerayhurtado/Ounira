-- Location of the people a family looks after, exercised across two families.
--
--   Family A: alice (owner, adult), bob (admin, adult), frank (viewer, adult),
--             carol (member, child), dave (viewer, elder)
--   Family B: erin (owner, adult), carol (member, adult)   <- carol belongs to both
begin;
select plan(30);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.com', '{"display_name": "Alice"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.com', '{"display_name": "Bob"}'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@example.com', '{"display_name": "Carol"}'),
  ('00000000-0000-0000-0000-00000000000d', 'dave@example.com', '{"display_name": "Dave"}'),
  ('00000000-0000-0000-0000-00000000000e', 'erin@example.com', '{"display_name": "Erin"}'),
  ('00000000-0000-0000-0000-00000000000f', 'frank@example.com', '{"display_name": "Frank"}');

set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select set_config('test.family_a', public.create_family('Family A')::text, true);
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000e", "role": "authenticated"}';
select set_config('test.family_b', public.create_family('Family B')::text, true);

reset role;
insert into public.family_members (family_id, user_id, role, kind) values
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000b', 'admin', 'adult'),
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000f', 'viewer', 'adult'),
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000c', 'member', 'child'),
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000d', 'viewer', 'elder'),
  (current_setting('test.family_b')::uuid, '00000000-0000-0000-0000-00000000000c', 'member', 'adult');

-- ---------------------------------------------------------------------------
-- Starting: only the person, only where the family looks after them
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select throws_ok(
  $$ select public.start_location_share(current_setting('test.family_a')::uuid) $$,
  '42501', 'not_authorized',
  'an adult does not share their location'
);
select throws_ok(
  $$ insert into public.location_shares (family_id, user_id)
     values (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000c') $$,
  '42501', null,
  'not even the owner can start a share for a child: it starts on the child''s phone'
);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated"}';
select lives_ok(
  $$ select public.start_location_share(current_setting('test.family_a')::uuid) $$,
  'a child shares with the family that looks after them'
);
select throws_ok(
  $$ select public.start_location_share(current_setting('test.family_b')::uuid) $$,
  '42501', 'not_authorized',
  'the same person does not share with a family where they are an adult'
);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000e", "role": "authenticated"}';
select throws_ok(
  $$ select public.start_location_share(current_setting('test.family_a')::uuid) $$,
  '42501', 'not_authorized',
  'nobody shares with a family they do not belong to'
);

-- ---------------------------------------------------------------------------
-- Publishing a position
-- ---------------------------------------------------------------------------
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated"}';
select is(
  (select public.publish_location(41.3874, 2.1686, 12)),
  1,
  'publishing reaches the caller''s share'
);
select is(
  (select public.publish_location(41.4036, 2.1744, 8)),
  1,
  'a newer position is accepted'
);
select results_eq(
  $$ select count(*)::int, max(latitude), max(longitude), max(accuracy_meters)
     from public.location_shares where user_id = '00000000-0000-0000-0000-00000000000c' $$,
  $$ values (1, 41.4036::double precision, 2.1744::double precision, 8::double precision) $$,
  'only the latest position is kept: the one before it is overwritten, not stored'
);
select throws_ok(
  $$ select public.publish_location(91, 2.17, 5) $$,
  'P0001', 'invalid_location',
  'a position outside the globe is refused'
);
select throws_ok(
  $$ update public.location_shares set latitude = 0, longitude = 0, recorded_at = now() $$,
  '42501', null,
  'positions cannot be written directly'
);
select throws_ok(
  $$ select public.pause_location_share(current_setting('test.family_a')::uuid) $$,
  '42501', 'not_authorized',
  'a child cannot pause'
);
select throws_ok(
  $$ delete from public.location_shares $$,
  '42501', null,
  'a child cannot delete their share either'
);

-- ---------------------------------------------------------------------------
-- Who can read
-- ---------------------------------------------------------------------------
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select results_eq(
  $$ select user_id, latitude from public.location_shares $$,
  $$ values ('00000000-0000-0000-0000-00000000000c'::uuid, 41.4036::double precision) $$,
  'an adult of the family sees where the child is'
);
select is(
  (select public.publish_location(40.4168, -3.7038, 20)),
  0,
  'an adult''s own position goes nowhere'
);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000f", "role": "authenticated"}';
select is(
  (select count(*)::int from public.location_shares),
  1,
  'every adult sees it, a read-only one included'
);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000d", "role": "authenticated"}';
select is_empty(
  $$ select 1 from public.location_shares $$,
  'an elder of the same family does not see where the child is'
);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000e", "role": "authenticated"}';
select is_empty(
  $$ select 1 from public.location_shares $$,
  'an adult of another family sees nothing, even one the child also belongs to'
);

reset role;
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok(
  $$ select 1 from public.location_shares $$,
  '42501', null,
  'a signed-out caller cannot read shares'
);
select throws_ok(
  $$ select public.publish_location(41.38, 2.17, 10) $$,
  '42501', null,
  'a signed-out caller cannot call the location functions'
);

-- ---------------------------------------------------------------------------
-- An elder pauses and resumes
-- ---------------------------------------------------------------------------
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000d", "role": "authenticated"}';
select public.start_location_share(current_setting('test.family_a')::uuid);
select public.publish_location(41.39, 2.16, 10);
select results_eq(
  $$ select user_id, latitude from public.location_shares $$,
  $$ values ('00000000-0000-0000-0000-00000000000d'::uuid, 41.39::double precision) $$,
  'the elder sees their own share, and only theirs'
);
select lives_ok(
  $$ select public.pause_location_share(current_setting('test.family_a')::uuid) $$,
  'an elder can pause'
);
select is(
  (select public.publish_location(41.39, 2.16, 10)),
  0,
  'nothing is recorded while paused'
);

-- An adult cannot pause for the elder, nor resume for them.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select results_eq(
  $$ select paused_at is not null, latitude is null from public.location_shares
     where user_id = '00000000-0000-0000-0000-00000000000d' $$,
  $$ values (true, true) $$,
  'the adults see that it is paused, and the position is gone'
);
select throws_ok(
  $$ select public.pause_location_share(current_setting('test.family_a')::uuid) $$,
  '42501', 'not_authorized',
  'an adult cannot pause on someone''s behalf'
);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000d", "role": "authenticated"}';
select public.start_location_share(current_setting('test.family_a')::uuid);
select is(
  (select public.publish_location(41.40, 2.15, 10)),
  1,
  'starting again resumes it'
);

-- ---------------------------------------------------------------------------
-- How it ends
-- ---------------------------------------------------------------------------
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select public.set_member_kind(current_setting('test.family_a')::uuid,
  '00000000-0000-0000-0000-00000000000c', 'adult');
reset role;
select is(
  (select count(*)::int from public.location_shares
   where user_id = '00000000-0000-0000-0000-00000000000c'),
  0,
  'when an adult stops marking someone as a child, the share and its position are deleted'
);

set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated"}';
select is(
  (select count(*)::int from public.location_shares),
  1,
  'and that person, now an adult, sees the elder'
);
select throws_ok(
  $$ select public.start_location_share(current_setting('test.family_a')::uuid) $$,
  '42501', 'not_authorized',
  'and can no longer share'
);

-- Changing between child and elder keeps the share running.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select public.set_member_kind(current_setting('test.family_a')::uuid,
  '00000000-0000-0000-0000-00000000000d', 'child');
reset role;
select is(
  (select count(*)::int from public.location_shares
   where user_id = '00000000-0000-0000-0000-00000000000d'),
  1,
  'changing an elder to a child does not interrupt the share'
);

set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select public.remove_family_member(current_setting('test.family_a')::uuid,
  '00000000-0000-0000-0000-00000000000d');
reset role;
select is(
  (select count(*)::int from public.location_shares
   where family_id = current_setting('test.family_a')::uuid),
  0,
  'leaving the family, or being removed from it, ends the share'
);

select * from finish();
rollback;
