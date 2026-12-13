-- Member kinds (adult, child, elder), exercised by five people across two families.
--
--   Family A: alice (owner), bob (admin), carol (member), dave (viewer)
--   Family B: erin (owner), carol (member)   <- carol belongs to both
begin;
select plan(15);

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

set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

select results_eq(
  $$ select distinct kind from public.get_family_members(current_setting('test.family_a')::uuid) $$,
  $$ values ('adult') $$,
  'everyone starts as an adult'
);

select lives_ok(
  $$ select public.set_member_kind(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000c', 'child') $$,
  'the owner can mark a member as a child'
);
select throws_ok(
  $$ select public.set_member_kind(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000a', 'elder') $$,
  '42501', 'not_authorized',
  'nobody changes their own kind, so the owner stays an adult'
);
select throws_ok(
  $$ select public.set_member_kind(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000b', 'child') $$,
  'P0001', 'dependent_cannot_administer',
  'an admin cannot be marked as someone the family looks after'
);
select throws_ok(
  $$ select public.set_member_kind(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000d', 'pet') $$,
  '42501', 'not_authorized',
  'a kind that does not exist is refused'
);
select throws_ok(
  $$ select public.update_member_role(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000c', 'admin') $$,
  '23514', null,
  'a child cannot be made an admin'
);

-- An admin has the same reach over kinds as over roles.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select lives_ok(
  $$ select public.set_member_kind(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000d', 'elder') $$,
  'an admin can mark a viewer as an elder'
);
select throws_ok(
  $$ select public.set_member_kind(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000a', 'elder') $$,
  '42501', 'not_authorized',
  'an admin cannot change the owner''s kind'
);

-- The people looked after decide nothing about kinds.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated"}';
select throws_ok(
  $$ select public.set_member_kind(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000d', 'adult') $$,
  '42501', 'not_authorized',
  'a member cannot change anyone''s kind'
);
select throws_ok(
  $$ update public.family_members set kind = 'adult'
     where user_id = '00000000-0000-0000-0000-00000000000c' $$,
  '42501', null,
  'a child cannot make themselves an adult by writing to the table'
);
select results_eq(
  $$ select kind from public.get_family_members(current_setting('test.family_b')::uuid)
     where user_id = '00000000-0000-0000-0000-00000000000c' $$,
  $$ values ('adult') $$,
  'the kind belongs to the family: a child in one is still an adult in another'
);

-- Someone from another family.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000e", "role": "authenticated"}';
select throws_ok(
  $$ select public.set_member_kind(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000d', 'adult') $$,
  '42501', 'not_authorized',
  'an outsider cannot change kinds'
);

reset role;
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok(
  $$ select public.set_member_kind(current_setting('test.family_a')::uuid,
       '00000000-0000-0000-0000-00000000000d', 'adult') $$,
  '42501', null,
  'a signed-out caller cannot change kinds'
);

reset role;
select results_eq(
  $$ select user_id, kind from public.family_members
     where family_id = current_setting('test.family_a')::uuid order by user_id $$,
  $$ values
       ('00000000-0000-0000-0000-00000000000a'::uuid, 'adult'),
       ('00000000-0000-0000-0000-00000000000b'::uuid, 'adult'),
       ('00000000-0000-0000-0000-00000000000c'::uuid, 'child'),
       ('00000000-0000-0000-0000-00000000000d'::uuid, 'elder') $$,
  'only the allowed changes were made'
);
-- Compared as a set: every row of a test shares one timestamp, so there is no order to rely on.
select set_eq(
  $$ select target_user_id, details ->> 'from' as was, details ->> 'to' as became
     from public.family_audit_log
     where action = 'member_kind_changed' and family_id = current_setting('test.family_a')::uuid $$,
  $$ values
       ('00000000-0000-0000-0000-00000000000c'::uuid, 'adult', 'child'),
       ('00000000-0000-0000-0000-00000000000d'::uuid, 'adult', 'elder') $$,
  'each change of kind is recorded'
);

select * from finish();
rollback;
