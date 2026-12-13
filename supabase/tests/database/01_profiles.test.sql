-- Profiles: automatic creation, own-row access and protected columns.
begin;
select plan(13);

-- Two unrelated people. Inserting into auth.users fires the profile trigger.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.com',
   '{"display_name": "  Alice  ", "locale": "ca", "timezone": "Europe/Madrid"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.com',
   '{"locale": "xx", "timezone": "Not/AZone"}');

select is(
  (select display_name from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  'Alice',
  'sign-up creates a profile with the trimmed display name'
);
select is(
  (select locale || '|' || timezone from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  'ca|Europe/Madrid',
  'a supported locale and a real timezone are kept'
);
select is(
  (select display_name || '|' || locale || '|' || coalesce(timezone, 'null')
   from public.profiles where id = '00000000-0000-0000-0000-00000000000b'),
  'Member|en|null',
  'missing or invalid sign-up metadata falls back to safe defaults'
);

-- Alice signed in.
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

select is(
  (select count(*) from public.profiles),
  1::bigint,
  'a user sees exactly one profile: their own'
);
select is_empty(
  $$ select 1 from public.profiles where id = '00000000-0000-0000-0000-00000000000b' $$,
  'a user cannot read another profile by its id'
);

select lives_ok(
  $$ update public.profiles set display_name = 'Alice M', locale = 'es'
     where id = '00000000-0000-0000-0000-00000000000a' $$,
  'a user can update their own name and locale'
);

update public.profiles set display_name = 'Hacked' where id = '00000000-0000-0000-0000-00000000000b';

select throws_ok(
  $$ update public.profiles set id = '00000000-0000-0000-0000-00000000000b'
     where id = '00000000-0000-0000-0000-00000000000a' $$,
  '42501', null,
  'a user cannot change their profile id'
);
select throws_ok(
  $$ update public.profiles set avatar_path = 'https://tracker.example/x.png'
     where id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', null,
  'a profile photo cannot be an address on the internet'
);
select throws_ok(
  $$ update public.profiles set locale = 'fr' where id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', null,
  'an unsupported locale is rejected by the database'
);
select throws_ok(
  $$ update public.profiles set display_name = '   ' where id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', null,
  'a blank display name is rejected by the database'
);
select throws_ok(
  $$ insert into public.profiles (id, display_name) values (gen_random_uuid(), 'Ghost') $$,
  '42501', null,
  'clients cannot insert profiles directly'
);
select throws_ok(
  $$ delete from public.profiles where id = '00000000-0000-0000-0000-00000000000a' $$,
  '42501', null,
  'clients cannot delete profiles directly'
);

reset role;

select is(
  (select display_name from public.profiles where id = '00000000-0000-0000-0000-00000000000b'),
  'Member',
  'an update aimed at another profile changed nothing'
);

select * from finish();
rollback;
