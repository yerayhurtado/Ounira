-- Invitations by shared code.
--
--   Family A: alice (owner), bob (admin), carol (member), dave (viewer)
--   Family B: erin (owner)
--   frank, gina and hugo belong to no family
begin;
select plan(48);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.com', '{"display_name": "Alice"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.com', '{"display_name": "Bob"}'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@example.com', '{"display_name": "Carol"}'),
  ('00000000-0000-0000-0000-00000000000d', 'dave@example.com', '{"display_name": "Dave"}'),
  ('00000000-0000-0000-0000-00000000000e', 'erin@example.com', '{"display_name": "Erin"}'),
  ('00000000-0000-0000-0000-00000000000f', 'frank@example.com', '{"display_name": "Frank"}'),
  ('00000000-0000-0000-0000-000000000010', 'gina@example.com', '{"display_name": "Gina"}'),
  ('00000000-0000-0000-0000-000000000011', 'hugo@example.com', '{"display_name": "Hugo"}');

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

-- ---------------------------------------------------------------------------
-- Who may create invitations, and for which role
-- ---------------------------------------------------------------------------
set local role authenticated;

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated"}';
select throws_ok(
  $$ select * from public.create_invitation(current_setting('test.family_a')::uuid, 'viewer') $$,
  '42501', 'not_authorized', 'a member cannot invite'
);
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000d", "role": "authenticated"}';
select throws_ok(
  $$ select * from public.create_invitation(current_setting('test.family_a')::uuid, 'viewer') $$,
  '42501', 'not_authorized', 'a viewer cannot invite'
);
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000e", "role": "authenticated"}';
select throws_ok(
  $$ select * from public.create_invitation(current_setting('test.family_a')::uuid, 'member') $$,
  '42501', 'not_authorized', 'an outsider cannot invite into another family'
);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select throws_ok(
  $$ select * from public.create_invitation(current_setting('test.family_a')::uuid, 'admin') $$,
  '42501', 'not_authorized', 'an admin cannot invite another admin'
);
select set_config('test.code_member',
  (select code from public.create_invitation(current_setting('test.family_a')::uuid, 'member')), true);
select set_config('test.code_bob_viewer',
  (select code from public.create_invitation(current_setting('test.family_a')::uuid, 'viewer')), true);
select matches(
  current_setting('test.code_member'),
  '^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$',
  'an admin can invite a member and gets a code in the XXXX-XXXX-XXXX format'
);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select throws_ok(
  $$ select * from public.create_invitation(current_setting('test.family_a')::uuid, 'owner') $$,
  '42501', 'not_authorized', 'nobody can invite an owner'
);
select set_config('test.code_admin',
  (select code from public.create_invitation(current_setting('test.family_a')::uuid, 'admin')), true);
select set_config('test.code_viewer',
  (select code from public.create_invitation(current_setting('test.family_a')::uuid, 'viewer')), true);
select set_config('test.code_spare',
  (select code from public.create_invitation(current_setting('test.family_a')::uuid, 'member')), true);
select isnt(
  current_setting('test.code_admin'), current_setting('test.code_viewer'),
  'the owner can invite at any role and every code is different'
);

-- ---------------------------------------------------------------------------
-- What clients can see and touch
-- ---------------------------------------------------------------------------
select is(
  (select count(*) from public.invitations where status = 'pending'),
  5::bigint,
  'the owner sees the pending invitations of their family'
);
select throws_ok(
  $$ select token_hash from public.invitations $$,
  '42501', null, 'the stored hash is not readable by clients'
);
select throws_ok(
  $$ insert into public.invitations (family_id, role, token_hash, created_by, expires_at)
     values (current_setting('test.family_a')::uuid, 'admin', 'x',
             '00000000-0000-0000-0000-00000000000a', now() + interval '1 day') $$,
  '42501', null, 'invitations cannot be inserted directly'
);
select throws_ok(
  $$ update public.invitations set role = 'admin' $$,
  '42501', null, 'invitations cannot be edited directly'
);
select throws_ok(
  $$ delete from public.invitations $$,
  '42501', null, 'invitations cannot be deleted directly'
);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated"}';
select is_empty(
  $$ select id from public.invitations $$, 'a member cannot see invitations'
);
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000e", "role": "authenticated"}';
select is_empty(
  $$ select id from public.invitations $$,
  'the owner of another family cannot see these invitations'
);

reset role;
select is(
  (select count(*) from public.invitations
   where token_hash = replace(current_setting('test.code_member'), '-', '')
      or token_hash like '%' || replace(current_setting('test.code_member'), '-', '') || '%'),
  0::bigint,
  'the code itself is not stored anywhere in the invitation'
);
select is(
  (select extract(day from expires_at - created_at)::int from public.invitations limit 1),
  7,
  'invitations expire after seven days'
);

-- ---------------------------------------------------------------------------
-- Accepting
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000f", "role": "authenticated"}';

select is(
  (select status from public.accept_invitation('AAAA-BBBB-CCCC')),
  'invalid', 'a code that was never issued is invalid'
);
select is(
  (select status from public.accept_invitation('')),
  'invalid', 'an empty code is invalid'
);
select is_empty(
  $$ select 1 from public.families $$,
  'failed attempts give no access to anything'
);

-- Typed in lower case, without dashes, with spaces.
select results_eq(
  $$ select status, family_id from public.accept_invitation(
       ' ' || lower(replace(current_setting('test.code_member'), '-', ' ')) || ' ') $$,
  $$ select 'joined'::text, current_setting('test.family_a')::uuid $$,
  'a valid code works however it is typed, and says which family was joined'
);
select is(
  (select role from public.family_members
   where family_id = current_setting('test.family_a')::uuid
     and user_id = '00000000-0000-0000-0000-00000000000f'),
  'member', 'the new member gets the role the invitation carried, nothing more'
);
select is(
  (select count(*) from public.families), 1::bigint, 'the new member can now read the family'
);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-000000000010", "role": "authenticated"}';
select is(
  (select status from public.accept_invitation(current_setting('test.code_member'))),
  'invalid', 'a code cannot be used a second time'
);

-- Someone who already belongs does not burn the invitation.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated"}';
select results_eq(
  $$ select status, family_id from public.accept_invitation(current_setting('test.code_admin')) $$,
  $$ select 'already_member'::text, current_setting('test.family_a')::uuid $$,
  'an existing member is told so'
);
select is(
  (select role from public.family_members
   where family_id = current_setting('test.family_a')::uuid
     and user_id = '00000000-0000-0000-0000-00000000000c'),
  'member', 'an existing member cannot use an invitation to raise their own role'
);

-- ---------------------------------------------------------------------------
-- Revoking
-- ---------------------------------------------------------------------------
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000e", "role": "authenticated"}';
select throws_ok(
  $$ select public.revoke_invitation((select id from public.invitations limit 1)) $$,
  '42501', 'not_authorized', 'an outsider cannot revoke'
);
select throws_ok(
  $$ select public.revoke_invitation(gen_random_uuid()) $$,
  '42501', 'not_authorized', 'revoking an unknown invitation looks the same as a forbidden one'
);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select throws_ok(
  $$ select public.revoke_invitation(
       (select id from public.invitations where role = 'admin' and status = 'pending')) $$,
  '42501', 'not_authorized', 'an admin cannot revoke an invitation to become admin'
);
select lives_ok(
  $$ select public.revoke_invitation(
       (select id from public.invitations
        where role = 'viewer' and status = 'pending'
          and created_by = '00000000-0000-0000-0000-00000000000a')) $$,
  'an admin can revoke a viewer invitation, even one the owner created'
);
select lives_ok(
  $$ select public.revoke_invitation(
       (select id from public.invitations where status = 'accepted')) $$,
  'revoking an invitation that was already used changes nothing and does not fail'
);
select is(
  (select count(*) from public.invitations where status = 'accepted'), 1::bigint,
  'a used invitation stays recorded as used'
);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-000000000010", "role": "authenticated"}';
select is(
  (select status from public.accept_invitation(current_setting('test.code_viewer'))),
  'invalid', 'a revoked code no longer works'
);

-- Expired.
reset role;
update public.invitations set expires_at = now() - interval '1 minute'
where token_hash = encode(sha256(convert_to(replace(current_setting('test.code_spare'), '-', ''), 'UTF8')), 'hex');
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-000000000010", "role": "authenticated"}';
select is(
  (select status from public.accept_invitation(current_setting('test.code_spare'))),
  'invalid', 'an expired code no longer works'
);

-- The inviter loses the permission: Bob, an admin, is made a plain member.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select public.update_member_role(current_setting('test.family_a')::uuid,
  '00000000-0000-0000-0000-00000000000b', 'member');
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-000000000010", "role": "authenticated"}';
select is(
  (select status from public.accept_invitation(current_setting('test.code_bob_viewer'))),
  'invalid', 'a code stops working when the person who issued it can no longer invite'
);

-- The admin invitation is still good, and joins at that role.
select is(
  (select status from public.accept_invitation(current_setting('test.code_admin'))),
  'joined', 'four failed attempts do not block a correct code'
);
select is(
  (select role from public.family_members
   where family_id = current_setting('test.family_a')::uuid
     and user_id = '00000000-0000-0000-0000-000000000010'),
  'admin', 'an owner''s admin invitation makes the new person an admin'
);

-- ---------------------------------------------------------------------------
-- Throttling
-- ---------------------------------------------------------------------------
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select set_config('test.code_fresh',
  (select code from public.create_invitation(current_setting('test.family_a')::uuid, 'viewer')), true);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-000000000011", "role": "authenticated"}';
select is(
  (select count(*) from generate_series(1, 10) as n,
     lateral public.accept_invitation('ZZZZ-ZZZZ-' || lpad(n::text, 4, '0')) as r
   where r.status = 'invalid'),
  10::bigint, 'ten wrong codes are each answered as invalid'
);
select is(
  (select status from public.accept_invitation('ZZZZ-ZZZZ-9999')),
  'rate_limited', 'the eleventh attempt within the hour is refused'
);
select is(
  (select status from public.accept_invitation(current_setting('test.code_fresh'))),
  'rate_limited', 'while throttled, even a correct code is refused'
);
select is_empty(
  $$ select 1 from public.family_members where user_id = '00000000-0000-0000-0000-000000000011' $$,
  'a throttled person has joined nothing'
);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000e", "role": "authenticated"}';
select is(
  (select status from public.accept_invitation('ZZZZ-ZZZZ-0000')),
  'invalid', 'the throttle is per person: someone else is not affected'
);

-- An hour later the throttled person can try again.
reset role;
update private.invitation_attempts set attempted_at = attempted_at - interval '61 minutes'
where user_id = '00000000-0000-0000-0000-000000000011';
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-000000000011", "role": "authenticated"}';
select is(
  (select status from public.accept_invitation(current_setting('test.code_fresh'))),
  'joined', 'the throttle lifts after an hour'
);

-- ---------------------------------------------------------------------------
-- Limit on pending invitations
-- ---------------------------------------------------------------------------
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000e", "role": "authenticated"}';
-- The role argument depends on n so the function really runs once per row.
select count(*) from generate_series(1, 20) as n,
  lateral public.create_invitation(
    current_setting('test.family_b')::uuid, case when n > 0 then 'member' end);
select is(
  (select count(*) from public.invitations
   where family_id = current_setting('test.family_b')::uuid and status = 'pending'),
  20::bigint, 'a family can have twenty pending invitations'
);
select throws_ok(
  $$ select * from public.create_invitation(current_setting('test.family_b')::uuid, 'member') $$,
  'P0001', 'invitation_limit_reached', 'the twenty-first is refused'
);
select public.revoke_invitation((select id from public.invitations
  where family_id = current_setting('test.family_b')::uuid limit 1));
select lives_ok(
  $$ select * from public.create_invitation(current_setting('test.family_b')::uuid, 'member') $$,
  'revoking one makes room for another'
);

-- ---------------------------------------------------------------------------
-- Signed-out callers and bookkeeping
-- ---------------------------------------------------------------------------
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok(
  $$ select * from public.accept_invitation('AAAA-BBBB-CCCC') $$,
  '42501', null, 'signed-out callers cannot use codes'
);
select throws_ok(
  $$ select id from public.invitations $$,
  '42501', null, 'signed-out callers cannot read invitations'
);

reset role;
select is(
  (select array_agg(distinct action order by action) from public.family_audit_log
   where family_id = current_setting('test.family_a')::uuid and action like 'invitation_%'),
  array['invitation_accepted', 'invitation_created', 'invitation_revoked'],
  'creating, accepting and revoking invitations are all recorded'
);

select * from finish();
rollback;
