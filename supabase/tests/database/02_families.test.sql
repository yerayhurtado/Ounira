-- Families, membership and roles, exercised by five people across two unrelated families.
--
--   Family A: alice (owner), bob (admin), carol (member), dave (viewer)
--   Family B: erin (owner), carol (member)   <- carol belongs to both
begin;
select plan(46);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.com', '{"display_name": "Alice"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.com', '{"display_name": "Bob"}'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@example.com', '{"display_name": "Carol"}'),
  ('00000000-0000-0000-0000-00000000000d', 'dave@example.com', '{"display_name": "Dave"}'),
  ('00000000-0000-0000-0000-00000000000e', 'erin@example.com', '{"display_name": "Erin"}');

-- ---------------------------------------------------------------------------
-- Creating families
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select set_config('test.family_a', public.create_family('  Family A  ')::text, true);

select is(
  (select name from public.families where id = current_setting('test.family_a')::uuid),
  'Family A',
  'create_family stores the trimmed name and the creator can read it'
);
select is(
  (select role from public.family_members
   where family_id = current_setting('test.family_a')::uuid
     and user_id = '00000000-0000-0000-0000-00000000000a'),
  'owner',
  'the creator becomes the owner in the same transaction'
);
select throws_ok(
  $$ select public.create_family('   ') $$,
  '23514', null,
  'a blank family name is rejected by the database'
);
select throws_ok(
  $$ insert into public.families (name, created_by)
     values ('Sneaky', '00000000-0000-0000-0000-00000000000a') $$,
  '42501', null,
  'families cannot be inserted directly, only through create_family'
);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000e", "role": "authenticated"}';
select set_config('test.family_b', public.create_family('Family B')::text, true);

-- Remaining memberships are set up directly; invitations are tested separately.
reset role;
insert into public.family_members (family_id, user_id, role) values
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000b', 'admin'),
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000c', 'member'),
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000d', 'viewer'),
  (current_setting('test.family_b')::uuid, '00000000-0000-0000-0000-00000000000c', 'member');

select throws_ok(
  $$ insert into public.family_members (family_id, user_id, role)
     values (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000e', 'owner') $$,
  '23505', null,
  'a family can never have two owners'
);

-- ---------------------------------------------------------------------------
-- Isolation between families
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000e", "role": "authenticated"}';

select is_empty(
  $$ select 1 from public.families where id = current_setting('test.family_a')::uuid $$,
  'knowing a family id does not let an outsider read the family'
);
select is_empty(
  $$ select 1 from public.family_members where family_id = current_setting('test.family_a')::uuid $$,
  'an outsider cannot read the roster table of another family'
);
select is_empty(
  $$ select * from public.get_family_members(current_setting('test.family_a')::uuid) $$,
  'an outsider gets an empty roster from get_family_members'
);
select is(
  (select count(*) from public.families),
  1::bigint,
  'a person in one family sees exactly one family'
);
select throws_ok(
  $$ insert into public.family_members (family_id, user_id, role)
     values (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000e', 'admin') $$,
  '42501', null,
  'an outsider cannot add themselves to a family'
);
select throws_ok(
  $$ select public.update_member_role(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000c', 'viewer') $$,
  '42501', 'not_authorized',
  'an outsider cannot change roles in another family'
);
select throws_ok(
  $$ select public.remove_family_member(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000c') $$,
  '42501', 'not_authorized',
  'an outsider cannot remove members of another family'
);
select throws_ok(
  $$ select public.leave_family(current_setting('test.family_a')::uuid) $$,
  '42501', 'not_authorized',
  'leaving a family you are not in is refused'
);

-- Carol belongs to both families.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated"}';
select is(
  (select count(*) from public.families),
  2::bigint,
  'a person in two families sees both'
);
select is(
  (select count(*) from public.get_family_members(current_setting('test.family_a')::uuid)),
  4::bigint,
  'a member sees the full roster of their family'
);
select is(
  (select display_name from public.get_family_members(current_setting('test.family_a')::uuid)
   where user_id = '00000000-0000-0000-0000-00000000000a'),
  'Alice',
  'the roster includes the display names of other members'
);
select is_empty(
  $$ select 1 from public.profiles where id <> '00000000-0000-0000-0000-00000000000c' $$,
  'sharing a family does not expose the other members'' full profiles'
);

-- ---------------------------------------------------------------------------
-- What a member (carol) and a viewer (dave) cannot do
-- ---------------------------------------------------------------------------
update public.families set name = 'Renamed by member' where id = current_setting('test.family_a')::uuid;
select is(
  (select name from public.families where id = current_setting('test.family_a')::uuid),
  'Family A',
  'a member cannot rename the family'
);
select throws_ok(
  $$ update public.family_members set role = 'owner'
     where user_id = '00000000-0000-0000-0000-00000000000c' $$,
  '42501', null,
  'a member cannot edit roles directly in the table'
);
select throws_ok(
  $$ delete from public.family_members where user_id = '00000000-0000-0000-0000-00000000000d' $$,
  '42501', null,
  'a member cannot delete membership rows directly'
);
select throws_ok(
  $$ select public.update_member_role(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000d', 'member') $$,
  '42501', 'not_authorized',
  'a member cannot change roles'
);
select throws_ok(
  $$ select public.remove_family_member(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000d') $$,
  '42501', 'not_authorized',
  'a member cannot remove people'
);
select throws_ok(
  $$ select count(*) from public.family_audit_log $$,
  '42501', null,
  'the audit log is not readable by clients'
);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000d", "role": "authenticated"}';
update public.families set name = 'Renamed by viewer' where id = current_setting('test.family_a')::uuid;
select is(
  (select name from public.families where id = current_setting('test.family_a')::uuid),
  'Family A',
  'a viewer cannot rename the family'
);
select throws_ok(
  $$ select public.update_member_role(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000c', 'viewer') $$,
  '42501', 'not_authorized',
  'a viewer cannot change roles'
);

-- ---------------------------------------------------------------------------
-- Admin (bob)
-- ---------------------------------------------------------------------------
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';

update public.families set name = 'Family A+' where id = current_setting('test.family_a')::uuid;
select is(
  (select name from public.families where id = current_setting('test.family_a')::uuid),
  'Family A+',
  'an admin can rename the family'
);
select throws_ok(
  $$ update public.families set created_by = '00000000-0000-0000-0000-00000000000b'
     where id = current_setting('test.family_a')::uuid $$,
  '42501', null,
  'nobody can rewrite who created a family'
);
select lives_ok(
  $$ select public.update_member_role(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000d', 'member') $$,
  'an admin can promote a viewer to member'
);
select throws_ok(
  $$ select public.update_member_role(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000c', 'admin') $$,
  '42501', 'not_authorized',
  'an admin cannot create other admins'
);
select throws_ok(
  $$ select public.update_member_role(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000a', 'member') $$,
  '42501', 'not_authorized',
  'an admin cannot demote the owner'
);
select throws_ok(
  $$ select public.update_member_role(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000b', 'owner') $$,
  '42501', 'not_authorized',
  'an admin cannot make themselves owner'
);
select throws_ok(
  $$ select public.remove_family_member(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000a') $$,
  '42501', 'not_authorized',
  'an admin cannot remove the owner'
);

-- ---------------------------------------------------------------------------
-- Owner (alice)
-- ---------------------------------------------------------------------------
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

select lives_ok(
  $$ select public.update_member_role(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000c', 'admin') $$,
  'the owner can make a member an admin'
);
select throws_ok(
  $$ select public.update_member_role(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000c', 'owner') $$,
  '42501', 'not_authorized',
  'the owner role cannot be handed out through a role change'
);
select throws_ok(
  $$ select public.update_member_role(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000a', 'admin') $$,
  '42501', 'not_authorized',
  'the owner cannot change their own role'
);
select throws_ok(
  $$ select public.leave_family(current_setting('test.family_a')::uuid) $$,
  'P0001', 'owner_cannot_leave',
  'the owner cannot leave the family'
);

-- Bob is an admin and Carol is now an admin too.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select throws_ok(
  $$ select public.remove_family_member(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000c') $$,
  '42501', 'not_authorized',
  'an admin cannot remove another admin'
);
select lives_ok(
  $$ select public.remove_family_member(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000d') $$,
  'an admin can remove a member'
);

-- Dave has just been removed.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000d", "role": "authenticated"}';
select is(
  (select count(*) from public.families) + (select count(*) from public.family_members),
  0::bigint,
  'a removed member immediately loses access to the family and its roster'
);

-- Bob leaves on his own.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select lives_ok(
  $$ select public.leave_family(current_setting('test.family_a')::uuid) $$,
  'an admin can leave the family'
);
select is_empty(
  $$ select 1 from public.families $$,
  'after leaving, the family is no longer readable'
);

-- ---------------------------------------------------------------------------
-- Signed-out callers and bookkeeping
-- ---------------------------------------------------------------------------
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok(
  $$ select count(*) from public.families $$,
  '42501', null,
  'signed-out callers cannot read families'
);
select throws_ok(
  $$ select public.create_family('Anonymous family') $$,
  '42501', null,
  'signed-out callers cannot create families'
);

-- Abuse protection: a person cannot own an unbounded number of families.
reset role;
with created as (
  insert into public.families (name, created_by)
  select 'Bulk ' || n, '00000000-0000-0000-0000-00000000000e' from generate_series(1, 49) as n
  returning id
)
insert into public.family_members (family_id, user_id, role)
select id, '00000000-0000-0000-0000-00000000000e', 'owner' from created;

set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000e", "role": "authenticated"}';
select throws_ok(
  $$ select public.create_family('One too many') $$,
  'P0001', 'family_limit_reached',
  'a person who already owns 50 families cannot create another'
);
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated"}';
select lives_ok(
  $$ select public.create_family('Carol''s own') $$,
  'the limit is per person and does not affect anyone else'
);

reset role;
select is(
  -- Sorted by name: every row in this test shares one transaction timestamp.
  (select array_agg(action order by action)
   from public.family_audit_log
   where family_id = current_setting('test.family_a')::uuid),
  array['family_created', 'member_left', 'member_removed', 'member_role_changed', 'member_role_changed'],
  'every membership change in the family was recorded'
);

select * from finish();
rollback;
