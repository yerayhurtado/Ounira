-- What each person sees and does, by what they are in the family.
--
--   Family A: alice (owner, adult), bob (member, adult), kid (member, child),
--             gran (member, elder)
begin;
select plan(32);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.com', '{"display_name": "Alice"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.com', '{"display_name": "Bob"}'),
  ('00000000-0000-0000-0000-00000000000c', 'kid@example.com', '{"display_name": "Kid"}'),
  ('00000000-0000-0000-0000-00000000000d', 'gran@example.com', '{"display_name": "Gran"}');

set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select set_config('test.family_a', public.create_family('Family A')::text, true);

reset role;
insert into public.family_members (family_id, user_id, role, kind) values
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000b', 'member', 'adult'),
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000c', 'member', 'child'),
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000d', 'member', 'elder');

create function pg_temp.new_event(p_title text, p_people uuid[], p_in_charge uuid[])
returns uuid
language sql
as $$
  select public.create_event(
    current_setting('test.family_a')::uuid, p_title, null,
    now() + interval '5 days', now() + interval '5 days 1 hour', false, 'Europe/Madrid', null,
    p_people, p_in_charge
  );
$$;

-- Alice writes three events: one for the child, one for the elder, one for the adults.
set local role authenticated;
select set_config('test.pickup', pg_temp.new_event('School pickup',
  array['00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c']::uuid[],
  array['00000000-0000-0000-0000-00000000000a']::uuid[])::text, true);
select set_config('test.checkup', pg_temp.new_event('Check-up',
  array['00000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-00000000000b']::uuid[],
  '{}'::uuid[])::text, true);
select set_config('test.lawyer', pg_temp.new_event('Lawyer',
  array['00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b']::uuid[],
  '{}'::uuid[])::text, true);

select is(
  (select string_agg(ep.attendance_status, ', ' order by ep.user_id)
   from public.event_participants as ep
   where ep.event_id = current_setting('test.checkup')::uuid),
  'pending, going',
  'an adult is asked whether they are coming; an elder is simply in the event'
);

-- The child.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated"}';
select is(
  (select string_agg(title, ', ') from public.events),
  'School pickup',
  'a child sees the events they are in, and no others'
);
select is(
  (select count(*) from public.event_participants where event_id = current_setting('test.lawyer')::uuid),
  0::bigint,
  'nor who takes part in the others'
);
select is(
  (select count(*) from public.event_participants where event_id = current_setting('test.pickup')::uuid),
  2::bigint,
  'a child sees who else is in their own events'
);
select is(
  (select attendance_status from public.event_participants
   where event_id = current_setting('test.pickup')::uuid
     and user_id = '00000000-0000-0000-0000-00000000000c'),
  'going',
  'a child is simply in the event too'
);
select throws_ok(
  $$ select public.respond_to_event(current_setting('test.pickup')::uuid, 'not_going') $$,
  '42501', null,
  'a child does not decide whether they are coming'
);
select throws_ok(
  $$ select pg_temp.new_event('Party', array['00000000-0000-0000-0000-00000000000c']::uuid[], '{}'::uuid[]) $$,
  '42501', null,
  'a child cannot create an event'
);
select throws_ok(
  $$ select public.update_event(current_setting('test.pickup')::uuid, 'No pickup', null,
       now() + interval '2 days', now() + interval '2 days 1 hour', false, 'Europe/Madrid', null,
       array['00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c']::uuid[],
       array['00000000-0000-0000-0000-00000000000a']::uuid[]) $$,
  '42501', null,
  'a child cannot change an event, even one they are in'
);
select throws_ok(
  $$ select public.delete_event(current_setting('test.pickup')::uuid) $$,
  '42501', null,
  'a child cannot delete an event'
);
select throws_ok(
  $$ select public.take_event_charge(current_setting('test.lawyer')::uuid) $$,
  '42501', null,
  'a child cannot take charge of an event'
);
select throws_ok(
  $$ select public.leave_family(current_setting('test.family_a')::uuid) $$,
  '42501', null,
  'a child cannot leave the family on their own'
);

-- The elder.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000d", "role": "authenticated"}';
select is(
  (select string_agg(title, ', ') from public.events),
  'Check-up',
  'an elder sees the events they are in, not the child''s nor the adults'''
);
select throws_ok(
  $$ select public.respond_to_event(current_setting('test.checkup')::uuid, 'not_going') $$,
  '42501', null,
  'an elder does not decide whether they are coming either'
);
select throws_ok(
  $$ select public.update_event(current_setting('test.checkup')::uuid, 'Changed', null,
       now() + interval '2 days', now() + interval '2 days 1 hour', false, 'Europe/Madrid', null,
       array['00000000-0000-0000-0000-00000000000d']::uuid[], '{}'::uuid[]) $$,
  '42501', null,
  'an elder cannot change an event somebody else wrote'
);
select throws_ok(
  $$ select public.take_event_charge(current_setting('test.checkup')::uuid) $$,
  '42501', null,
  'nor take charge of it'
);
select lives_ok(
  $$ select set_config('test.walk', pg_temp.new_event('Walk with Bob',
       array['00000000-0000-0000-0000-00000000000b']::uuid[],
       array['00000000-0000-0000-0000-00000000000d']::uuid[])::text, true) $$,
  'an elder can write an event, and be in charge of it'
);
select is(
  (select string_agg(title, ', ' order by title) from public.events),
  'Check-up, Walk with Bob',
  'and sees the events they wrote'
);
select lives_ok(
  $$ select public.update_event(current_setting('test.walk')::uuid, 'Walk', null,
       now() + interval '2 days', now() + interval '2 days 1 hour', false, 'Europe/Madrid', null,
       array['00000000-0000-0000-0000-00000000000b']::uuid[], '{}'::uuid[]) $$,
  'an elder can change the events they wrote'
);
select is(
  (select string_agg(title, ', ' order by title) from public.events),
  'Check-up, Walk',
  'and still sees one they wrote after taking themselves out of it'
);
select lives_ok(
  $$ select public.delete_event(current_setting('test.walk')::uuid) $$,
  'and delete them'
);
select lives_ok(
  $$ select public.leave_family(current_setting('test.family_a')::uuid) $$,
  'an elder can leave the family'
);
reset role;
insert into public.family_members (family_id, user_id, role, kind) values
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000d', 'member', 'elder');
set local role authenticated;

-- The adults.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select is(
  (select count(*) from public.events),
  3::bigint,
  'an adult sees the whole calendar'
);
select lives_ok(
  $$ select public.respond_to_event(current_setting('test.lawyer')::uuid, 'maybe') $$,
  'and answers whether they are coming'
);

-- An adult who becomes an elder is no longer waited for.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select public.set_member_kind(
  current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000b', 'elder');
select is(
  (select string_agg(ep.attendance_status, ', ' order by e.title)
   from public.event_participants as ep
   join public.events as e on e.id = ep.event_id
   where ep.user_id = '00000000-0000-0000-0000-00000000000b'),
  'going, maybe',
  'what they had not answered is settled; what they had answered stays'
);

-- News by kind.
reset role;
select is(
  (select string_agg(n.type, ', ' order by n.type) from public.notifications as n
   where n.user_id = '00000000-0000-0000-0000-00000000000c'),
  'event_added',
  'a child hears about the events they are put in'
);
select is(
  (select count(*) from public.notifications as n
   where n.user_id = '00000000-0000-0000-0000-00000000000b' and n.type = 'kind_changed'),
  1::bigint,
  'and anyone is told when their own kind changes'
);
select private.notify('00000000-0000-0000-0000-00000000000c',
  current_setting('test.family_a')::uuid, 'event_response', '{}'::jsonb);
select private.notify('00000000-0000-0000-0000-00000000000d',
  current_setting('test.family_a')::uuid, 'location_paused', '{}'::jsonb);
select is(
  (select count(*) from public.notifications as n
   where n.type in ('event_response', 'location_paused')
     and n.user_id in ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000d')),
  0::bigint,
  'no answers reach a child, and no news of where people are reaches a child or an elder'
);

-- Reminders: the day before, and within the hour before.
update public.events
set created_at = now() - interval '2 days',
    starts_at = now() + interval '20 hours',
    ends_at = now() + interval '21 hours'
where id = current_setting('test.pickup')::uuid;

create function pg_temp.reminded(p_lead text)
returns bigint
language sql
as $$
  select count(*) from public.notifications as n
  where n.type = 'event_reminder'
    and n.family_id = current_setting('test.family_a')::uuid
    and n.data ->> 'event_id' = current_setting('test.pickup')
    and n.data ->> 'lead' = p_lead;
$$;

select private.send_event_reminders();
select is(pg_temp.reminded('day'), 2::bigint, 'everyone in tomorrow''s event is reminded of it');
select is(
  (select n.data ->> 'lead' from public.notifications as n
   where n.user_id = '00000000-0000-0000-0000-00000000000c' and n.type = 'event_reminder'),
  'day',
  'the child among them'
);
select private.send_event_reminders();
select is(pg_temp.reminded('day'), 2::bigint, 'and nobody is reminded twice');

update public.events
set starts_at = now() + interval '40 minutes', ends_at = now() + interval '2 hours'
where id = current_setting('test.pickup')::uuid;

select private.send_event_reminders();
select is(pg_temp.reminded('soon'), 2::bigint, 'they are reminded again within the hour before');
select is(
  (select count(*) from public.notifications as n
   where n.type = 'event_reminder'
     and n.family_id = current_setting('test.family_a')::uuid
     and n.data ->> 'event_id' <> current_setting('test.pickup')),
  0::bigint,
  'events further away are left alone'
);

select * from finish();
rollback;
