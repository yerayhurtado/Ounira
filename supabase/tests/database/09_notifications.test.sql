-- Notifications: who is told what, and that nobody reads someone else's.
--
--   Family A: alice (owner), bob (member), gran (viewer, elder)
--   carol joins later
begin;
select plan(36);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.com', '{"display_name": "Alice"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.com', '{"display_name": "Bob"}'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@example.com', '{"display_name": "Carol"}'),
  ('00000000-0000-0000-0000-00000000000d', 'gran@example.com', '{"display_name": "Gran"}');

set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select set_config('test.family_a', public.create_family('Family A')::text, true);

reset role;
insert into public.family_members (family_id, user_id, role, kind) values
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000b', 'member', 'adult'),
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000d', 'viewer', 'elder');
-- Setting the family up is not what is being tested.
delete from public.notifications;

-- How many times a person was told one kind of thing. Read as the database owner.
create function pg_temp.told(p_user text, p_type text)
returns bigint language sql as $$
  select count(*) from public.notifications
  where user_id = ('00000000-0000-0000-0000-00000000000' || p_user)::uuid and type = p_type;
$$;

-- ---------------------------------------------------------------------------
-- Events
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('test.pickup', public.create_event(
  current_setting('test.family_a')::uuid, 'School pickup', null,
  now() + interval '2 days', now() + interval '2 days 1 hour', false, 'Europe/Madrid', 'School',
  array['00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b']::uuid[],
  array['00000000-0000-0000-0000-00000000000a']::uuid[]
)::text, true);

reset role;
select is(pg_temp.told('b', 'event_added'), 1::bigint, 'someone put in an event by another person is told');
select is(
  (select count(*) from public.notifications where user_id = '00000000-0000-0000-0000-00000000000a'),
  0::bigint,
  'the person who wrote the event is not told about it'
);
select is(
  (select data ->> 'title' || ' / ' || (data ->> 'actor_name') from public.notifications
   where user_id = '00000000-0000-0000-0000-00000000000b' and type = 'event_added'),
  'School pickup / Alice',
  'the notification carries what is needed to say it: the event and who did it'
);

-- Bob answers. He says no: an adult who says they are going takes the event, which is
-- other news (see 12_decline_releases_charge).
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select public.respond_to_event(current_setting('test.pickup')::uuid, 'not_going');
reset role;
select is(
  (select data ->> 'status' from public.notifications
   where user_id = '00000000-0000-0000-0000-00000000000a' and type = 'event_response'),
  'not_going',
  'the person who wrote an event is told when someone answers'
);

-- Alice answers her own event.
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select public.respond_to_event(current_setting('test.pickup')::uuid, 'going');
reset role;
select is(pg_temp.told('a', 'event_response'), 1::bigint, 'nobody is told about their own answer');

-- In the app each change is its own transaction, with its own instant. Here the whole
-- file is one, so what was written before is pushed into the past by hand: the
-- database tells "already told in this same change" by that instant.
create function pg_temp.time_passes()
returns void language sql as $$
  update public.notifications set created_at = created_at - interval '1 minute';
$$;

-- Alice moves the event.
select pg_temp.time_passes();
set local role authenticated;
select public.update_event(
  current_setting('test.pickup')::uuid, 'School pickup', null,
  now() + interval '3 days', now() + interval '3 days 1 hour', false, 'Europe/Madrid', 'School',
  array['00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b']::uuid[],
  array['00000000-0000-0000-0000-00000000000a']::uuid[]
);
-- The end of the change, which is when people are told.
set constraints all immediate;
set constraints all deferred;
reset role;
select is(pg_temp.told('b', 'event_changed'), 1::bigint, 'a participant is told when the event moves');
select is(pg_temp.told('a', 'event_changed'), 0::bigint, 'the person who moved it is not');

-- Alice moves it again and adds Gran in the same change.
select pg_temp.time_passes();
set local role authenticated;
select public.update_event(
  current_setting('test.pickup')::uuid, 'School pickup', null,
  now() + interval '4 days', now() + interval '4 days 1 hour', false, 'Europe/Madrid', 'School',
  array['00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b',
        '00000000-0000-0000-0000-00000000000d']::uuid[],
  array['00000000-0000-0000-0000-00000000000a']::uuid[]
);
set constraints all immediate;
set constraints all deferred;
reset role;
select is(pg_temp.told('d', 'event_added'), 1::bigint, 'someone added while the event moves is told they were added');
select is(pg_temp.told('d', 'event_changed'), 0::bigint, 'and is not told twice about the same change');
select is(pg_temp.told('b', 'event_changed'), 2::bigint, 'the others are told it moved');

-- Only the title changes.
select pg_temp.time_passes();
set local role authenticated;
select public.update_event(
  current_setting('test.pickup')::uuid, 'Pickup at school', null,
  now() + interval '4 days', now() + interval '4 days 1 hour', false, 'Europe/Madrid', 'School',
  array['00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b',
        '00000000-0000-0000-0000-00000000000d']::uuid[],
  array['00000000-0000-0000-0000-00000000000a']::uuid[]
);
set constraints all immediate;
set constraints all deferred;
reset role;
select is(pg_temp.told('b', 'event_changed'), 2::bigint, 'a change that moves nothing in time or place tells nobody');

-- An event nobody is in charge of, and Bob takes it.
set local role authenticated;
select set_config('test.doctor', public.create_event(
  current_setting('test.family_a')::uuid, 'Doctor', null,
  now() + interval '5 days', now() + interval '5 days 1 hour', false, 'Europe/Madrid', null,
  array['00000000-0000-0000-0000-00000000000a']::uuid[], '{}'::uuid[]
)::text, true);
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select public.take_event_charge(current_setting('test.doctor')::uuid);
reset role;
select is(pg_temp.told('a', 'event_charge_taken'), 1::bigint, 'the person who wrote an event is told when someone takes charge of it');
select is(pg_temp.told('a', 'event_response'), 1::bigint, 'and that is one piece of news, not two');

-- Alice deletes the pickup.
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select public.delete_event(current_setting('test.pickup')::uuid);
reset role;
select is(pg_temp.told('b', 'event_cancelled'), 1::bigint, 'a participant is told when an event to come is cancelled');
select is(
  (select data ->> 'title' from public.notifications
   where user_id = '00000000-0000-0000-0000-00000000000b' and type = 'event_cancelled'),
  'Pickup at school',
  'and can still read which event it was'
);

-- ---------------------------------------------------------------------------
-- Location
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000d", "role": "authenticated"}';
select public.start_location_share(current_setting('test.family_a')::uuid);
reset role;
select is(
  pg_temp.told('a', 'location_started') + pg_temp.told('b', 'location_started'),
  2::bigint,
  'the adults of the family are told when someone they look after starts sharing'
);
select is(pg_temp.told('d', 'location_started'), 0::bigint, 'the person sharing is not');
select is(
  (select data - 'user_id' from public.notifications
   where user_id = '00000000-0000-0000-0000-00000000000a' and type = 'location_started'),
  '{"name": "Gran"}'::jsonb,
  'a location notification says who, and never where'
);

set local role authenticated;
select public.pause_location_share(current_setting('test.family_a')::uuid);
select public.start_location_share(current_setting('test.family_a')::uuid);
reset role;
select is(
  pg_temp.told('a', 'location_paused') || '/' || pg_temp.told('a', 'location_resumed'),
  '1/1',
  'the adults are told of a pause and of its end'
);

-- ---------------------------------------------------------------------------
-- Family
-- ---------------------------------------------------------------------------
-- Carol joins, as she would by accepting an invitation.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated"}';
insert into public.family_members (family_id, user_id, role) values
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000c', 'member');
select is(pg_temp.told('a', 'member_joined'), 1::bigint, 'the people who run the family are told when someone joins');
select is(
  pg_temp.told('b', 'member_joined') + pg_temp.told('c', 'member_joined'),
  0::bigint,
  'the other members and the newcomer are not'
);

set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select public.set_member_kind(
  current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000c', 'child'
);
select public.update_member_role(
  current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000b', 'admin'
);
reset role;
select is(
  (select data ->> 'kind' from public.notifications
   where user_id = '00000000-0000-0000-0000-00000000000c' and type = 'kind_changed'),
  'child',
  'a person is told when somebody changes their kind'
);
select is(
  (select data ->> 'role' || ' by ' || (data ->> 'actor_name') from public.notifications
   where user_id = '00000000-0000-0000-0000-00000000000b' and type = 'role_changed'),
  'admin by Alice',
  'and when somebody changes their role'
);

-- ---------------------------------------------------------------------------
-- Preferences
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select lives_ok(
  $$ insert into public.notification_preferences (user_id, events)
     values ('00000000-0000-0000-0000-00000000000b', false) $$,
  'a person can turn a kind of notification off'
);
select throws_ok(
  $$ insert into public.notification_preferences (user_id, events)
     values ('00000000-0000-0000-0000-00000000000a', false) $$,
  '42501', null,
  'but not for someone else'
);

set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select public.create_event(
  current_setting('test.family_a')::uuid, 'Dinner', null,
  now() + interval '6 days', now() + interval '6 days 2 hours', false, 'Europe/Madrid', null,
  array['00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b']::uuid[],
  '{}'::uuid[]
);
reset role;
select is(pg_temp.told('b', 'event_added'), 1::bigint, 'a kind that is turned off is not written at all');

-- ---------------------------------------------------------------------------
-- Who can read and change a notification
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select is(
  (select count(*) from public.notifications where user_id <> '00000000-0000-0000-0000-00000000000b'),
  0::bigint,
  'a person sees nobody else''s notifications'
);
select ok(
  (select count(*) from public.notifications) > 0,
  'and sees their own'
);
select throws_ok(
  $$ insert into public.notifications (user_id, type)
     values ('00000000-0000-0000-0000-00000000000a', 'member_joined') $$,
  '42501', null,
  'nobody can write a notification for someone'
);
select throws_ok(
  $$ update public.notifications set type = 'member_joined' $$,
  '42501', null,
  'what a notification says cannot be changed'
);
update public.notifications set read_at = now();
reset role;
select is(
  (select count(*) from public.notifications
   where user_id = '00000000-0000-0000-0000-00000000000b' and read_at is null),
  0::bigint,
  'a person can mark their notifications as read'
);
select is(
  (select count(*) from public.notifications
   where user_id <> '00000000-0000-0000-0000-00000000000b' and read_at is not null),
  0::bigint,
  'and that touches nobody else''s'
);

set local role anon;
select throws_ok(
  $$ select count(*) from public.notifications $$,
  '42501', null,
  'someone who is not signed in reads nothing'
);

-- ---------------------------------------------------------------------------
-- Phones
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select public.register_push_token('ExponentPushToken[abcdefghijklmnop]', 'ios');
select throws_ok(
  $$ select public.register_push_token('https://example.com/steal', 'ios') $$,
  '23514', null,
  'only a push address of the notification service is accepted'
);
select throws_ok(
  $$ select count(*) from public.push_tokens $$,
  '42501', null,
  'nobody can list the phones of people'
);

-- Alice signs in on the same phone; Bob, who no longer owns it, tries to remove it.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select public.register_push_token('ExponentPushToken[abcdefghijklmnop]', 'ios');
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select public.unregister_push_token('ExponentPushToken[abcdefghijklmnop]');
reset role;
select is(
  (select user_id from public.push_tokens where token = 'ExponentPushToken[abcdefghijklmnop]'),
  '00000000-0000-0000-0000-00000000000a'::uuid,
  'a phone belongs to whoever is signed in on it now, and only they can remove it'
);

select * from finish();
rollback;
