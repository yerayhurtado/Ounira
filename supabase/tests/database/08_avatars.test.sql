-- Profile photos: who can add, see and remove them.
--
--   Family A: alice (owner), bob (member)
--   carol belongs to no family of theirs
begin;
select plan(14);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.com', '{"display_name": "Alice"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.com', '{"display_name": "Bob"}'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@example.com', '{"display_name": "Carol"}');

set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select set_config('test.family_a', public.create_family('Family A')::text, true);

reset role;
insert into public.family_members (family_id, user_id, role) values
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000b', 'member');

select is(
  (select public from storage.buckets where id = 'avatars'),
  false,
  'the bucket of profile photos is private'
);

-- Alice signed in.
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values
       ('avatars', '00000000-0000-0000-0000-00000000000a/photo-0001.jpg') $$,
  'a person can add a photo to their own folder'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values
       ('avatars', '00000000-0000-0000-0000-00000000000b/photo-0002.jpg') $$,
  '42501', null,
  'a person cannot add a photo to someone else''s folder'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values
       ('avatars', '00000000-0000-0000-0000-00000000000a/nested/photo-0003.jpg') $$,
  '42501', null,
  'a photo has one fixed place: nothing can be nested or named freely'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values
       ('avatars', '00000000-0000-0000-0000-00000000000a/script-0004.html') $$,
  '42501', null,
  'only .jpg files are accepted'
);

select lives_ok(
  $$ update public.profiles set avatar_path = '00000000-0000-0000-0000-00000000000a/photo-0001.jpg'
     where id = '00000000-0000-0000-0000-00000000000a' $$,
  'a person can point their profile at a photo of their own'
);
select throws_ok(
  $$ update public.profiles set avatar_path = '00000000-0000-0000-0000-00000000000b/photo-0002.jpg'
     where id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', null,
  'a profile cannot point at a photo in someone else''s folder'
);
select lives_ok(
  $$ update public.profiles set avatar_path = null
     where id = '00000000-0000-0000-0000-00000000000a' $$,
  'a person can take their photo off their profile'
);
update public.profiles set avatar_path = '00000000-0000-0000-0000-00000000000a/photo-0001.jpg'
where id = '00000000-0000-0000-0000-00000000000a';

select is(
  (select count(*)::int from storage.objects where bucket_id = 'avatars'),
  1,
  'a person sees their own photo'
);

-- Bob shares a family with Alice.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';

select is(
  (select count(*)::int from storage.objects
   where bucket_id = 'avatars' and name like '00000000-0000-0000-0000-00000000000a/%'),
  1,
  'someone of the same family sees the photo'
);
select results_eq(
  $$ select avatar_path from public.get_family_members(current_setting('test.family_a')::uuid)
     where user_id = '00000000-0000-0000-0000-00000000000a' $$,
  $$ values ('00000000-0000-0000-0000-00000000000a/photo-0001.jpg') $$,
  'the roster tells the family where each person''s photo is'
);
select is_empty(
  $$ update public.profiles set avatar_path = null
     where id = '00000000-0000-0000-0000-00000000000a' returning 1 $$,
  'nobody can change someone else''s photo'
);
select is(
  (select count(*)::int from storage.objects as o
   where o.bucket_id = 'avatars'
     and o.name like '00000000-0000-0000-0000-00000000000a/%'
     and (storage.foldername(o.name))[1] = (select auth.uid())::text),
  0,
  'the rule that allows deleting a photo covers only one''s own folder'
);

-- Carol shares no family with Alice.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated"}';

select is(
  (select count(*)::int from storage.objects where bucket_id = 'avatars'),
  0,
  'someone outside the family sees no photo at all'
);

select * from finish();
rollback;
