-- How the elders are today: who can say it, who can read it, who is told, and that
-- only today's answer exists.
--
--   Family A: alice (owner), bob (member): adults
--             gran, nana (members): elders          leo (member): child
--   Family B: zoe (owner): adult                    gran (member): elder there too
begin;
select plan(38);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.com', '{"display_name": "Alice"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.com', '{"display_name": "Bob"}'),
  ('00000000-0000-0000-0000-00000000000d', 'gran@example.com', '{"display_name": "Gran"}'),
  ('00000000-0000-0000-0000-00000000000e', 'leo.checkin@example.com', '{"display_name": "Leo"}'),
  ('00000000-0000-0000-0000-00000000000f', 'nana.checkin@example.com', '{"display_name": "Nana"}'),
  ('00000000-0000-0000-0000-000000000010', 'zoe.checkin@example.com', '{"display_name": "Zoe"}');

set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select set_config('test.family_a', public.create_family('Family A')::text, true);
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-000000000010", "role": "authenticated"}';
select set_config('test.family_b', public.create_family('Family B')::text, true);

reset role;
insert into public.family_members (family_id, user_id, role, kind) values
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000b', 'member', 'adult'),
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000d', 'member', 'elder'),
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000f', 'member', 'elder'),
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000e', 'member', 'child'),
  (current_setting('test.family_b')::uuid, '00000000-0000-0000-0000-00000000000d', 'member', 'elder');
-- Whatever a local database already holds is set aside until the rollback.
delete from public.notifications;
delete from public.daily_check_ins;

-- Whoever is calling from here on.
create function pg_temp.as_user(p_user text)
returns void language plpgsql as $$
begin
  perform set_config(
    'request.jwt.claims',
    format('{"sub": "%s", "role": "authenticated"}', lpad(p_user, 36, '00000000-0000-0000-0000-000000000000')),
    true
  );
end;
$$;

-- How many times a person was told one kind of thing. Read as the database owner.
create function pg_temp.told(p_user text, p_type text)
returns bigint language sql as $$
  select count(*) from public.notifications
  where user_id = lpad(p_user, 36, '00000000-0000-0000-0000-000000000000')::uuid and type = p_type;
$$;

-- What a person said in a family, as the database owner sees it.
create function pg_temp.said(p_user text, p_family text)
returns text language sql as $$
  select coalesce(mood, 'nothing') from public.daily_check_ins
  where user_id = lpad(p_user, 36, '00000000-0000-0000-0000-000000000000')::uuid
    and family_id = current_setting('test.family_' || p_family)::uuid;
$$;

-- A timezone where it is that hour right now, so that mornings can be tested at any time.
create function pg_temp.zone_at(p_hour integer)
returns text language sql as $$
  select tz.name from pg_catalog.pg_timezone_names as tz
  where tz.name like 'Etc/GMT%'
    and extract(hour from now() at time zone tz.name) = p_hour
  order by tz.name limit 1;
$$;

-- ---------------------------------------------------------------------------
-- Turning it on
-- ---------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('d');
select lives_ok(
  $$ select public.start_daily_check_in(current_setting('test.family_a')::uuid, 'Europe/Madrid') $$,
  'an elder turns it on for a family, from their own account'
);
select lives_ok(
  $$ select public.start_daily_check_in(current_setting('test.family_b')::uuid, 'Not/AZone') $$,
  'and for another family; a clock the database does not know is taken as UTC'
);
select pg_temp.as_user('b');
select throws_ok(
  $$ select public.start_daily_check_in(current_setting('test.family_a')::uuid, 'Europe/Madrid') $$,
  '42501', null, 'an adult is not asked how they are'
);
select pg_temp.as_user('e');
select throws_ok(
  $$ select public.start_daily_check_in(current_setting('test.family_a')::uuid, 'Europe/Madrid') $$,
  '42501', null, 'nor a child'
);
select pg_temp.as_user('10');
select throws_ok(
  $$ select public.start_daily_check_in(current_setting('test.family_a')::uuid, 'Europe/Madrid') $$,
  '42501', null, 'nor someone from another family'
);
reset role;
select is(
  (select string_agg(timezone, ', ' order by timezone) from public.daily_check_ins),
  'Europe/Madrid, UTC',
  'each family keeps the clock the person lives by'
);

-- ---------------------------------------------------------------------------
-- Answering, and who can read it
-- ---------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('d');
select is(
  public.answer_daily_check_in('okay', 'Europe/Madrid'), 2,
  'an answer goes to every family the person turned it on for'
);
select is(
  (select day from public.daily_check_ins where family_id = current_setting('test.family_a')::uuid),
  (now() at time zone 'Europe/Madrid')::date,
  'it is for the person''s own day'
);
select is((select count(*) from public.daily_check_ins), 2::bigint, 'the person reads their own answers');

select pg_temp.as_user('a');
select is(
  (select mood from public.daily_check_ins where user_id = '00000000-0000-0000-0000-00000000000d'),
  'okay',
  'an adult of the family reads how the elder is'
);
select is((select count(*) from public.daily_check_ins), 1::bigint, 'but not what they told another family');

select pg_temp.as_user('f');
select is((select count(*) from public.daily_check_ins), 0::bigint, 'another elder of the family reads nothing');
select is(
  public.answer_daily_check_in('good', 'Europe/Madrid'), 0,
  'and an answer from someone who has it turned off goes nowhere'
);
select pg_temp.as_user('e');
select is((select count(*) from public.daily_check_ins), 0::bigint, 'a child of the family reads nothing');

select pg_temp.as_user('d');
select throws_ok(
  $$ select public.answer_daily_check_in('terrible', 'Europe/Madrid') $$,
  'P0001', 'invalid_mood', 'only the three answers are accepted'
);
select throws_ok(
  $$ update public.daily_check_ins set mood = 'good' $$,
  '42501', null, 'the answer cannot be written past the function, not even one''s own'
);
select pg_temp.as_user('a');
select throws_ok(
  $$ insert into public.daily_check_ins (family_id, user_id, mood, day, answered_at)
     values (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000f',
             'bad', current_date, now()) $$,
  '42501', null, 'and nobody can answer for someone else'
);
set local role anon;
select throws_ok(
  $$ select count(*) from public.daily_check_ins $$,
  '42501', null, 'someone who is not signed in reads nothing'
);

-- ---------------------------------------------------------------------------
-- Who is told
-- ---------------------------------------------------------------------------
reset role;
select is(
  (select count(*) from public.notifications),
  0::bigint,
  'saying "so-so" tells nobody, and neither does turning it on'
);

set local role authenticated;
select pg_temp.as_user('d');
select public.answer_daily_check_in('bad', 'Europe/Madrid');
reset role;
select is(
  pg_temp.told('a', 'check_in_bad') || '/' || pg_temp.told('b', 'check_in_bad') || '/' || pg_temp.told('10', 'check_in_bad'),
  '1/1/1',
  'the adults of each family the elder told are told when they say they are not well'
);
select is(
  pg_temp.told('d', 'check_in_bad') + pg_temp.told('f', 'check_in_bad') + pg_temp.told('e', 'check_in_bad'),
  0::bigint,
  'the elder, the other elder and the child are not'
);
select is(
  (select data from public.notifications
   where user_id = '00000000-0000-0000-0000-00000000000a' and type = 'check_in_bad'),
  '{"name": "Gran", "user_id": "00000000-0000-0000-0000-00000000000d"}'::jsonb,
  'the news says who, and nothing else'
);

set local role authenticated;
select public.answer_daily_check_in('bad', 'Europe/Madrid');
reset role;
select is(pg_temp.told('a', 'check_in_bad'), 1::bigint, 'saying it again the same day is not news');

-- Bob prefers not to hear it.
insert into public.notification_preferences (user_id, wellbeing)
values ('00000000-0000-0000-0000-00000000000b', false);

-- ---------------------------------------------------------------------------
-- Only today
-- ---------------------------------------------------------------------------
-- A night goes by.
update public.daily_check_ins set day = day - 1;
select private.tend_daily_check_ins();
select is(
  pg_temp.said('d', 'a') || ' / ' || pg_temp.said('d', 'b'),
  'nothing / nothing',
  'when the person''s day is over, what they said is erased'
);
select is(
  (select count(*) from public.daily_check_ins where answered_at is not null or day is not null),
  0::bigint,
  'with when they said it'
);

set local role authenticated;
select public.answer_daily_check_in('bad', 'Europe/Madrid');
reset role;
select is(pg_temp.told('a', 'check_in_bad'), 2::bigint, 'not being well on another day is news again');
select is(pg_temp.told('b', 'check_in_bad'), 1::bigint, 'but not for someone who turned that kind of news off');

-- ---------------------------------------------------------------------------
-- The reminder
-- ---------------------------------------------------------------------------
-- It is mid-morning for Gran, who turned this on days ago and has said nothing today.
update public.daily_check_ins
set mood = null, day = null, answered_at = null,
    started_at = now() - interval '3 days', timezone = pg_temp.zone_at(10);
select is(private.tend_daily_check_ins(), 1, 'someone who has not answered is reminded in the morning');
select is(pg_temp.told('d', 'check_in_reminder'), 1::bigint, 'once, however many families they tell');
select is(private.tend_daily_check_ins(), 0, 'and not again that day');

-- It is the afternoon for Nana, who has not answered either.
set local role authenticated;
select pg_temp.as_user('f');
select public.start_daily_check_in(current_setting('test.family_a')::uuid, pg_temp.zone_at(16));
reset role;
update public.daily_check_ins set started_at = now() - interval '3 days'
where user_id = '00000000-0000-0000-0000-00000000000f';
select private.tend_daily_check_ins();
select is(pg_temp.told('f', 'check_in_reminder'), 0::bigint, 'nobody is reminded outside the morning');

-- It becomes mid-morning for her, but she has just said how she is.
set local role authenticated;
select public.answer_daily_check_in('good', pg_temp.zone_at(10));
reset role;
select private.tend_daily_check_ins();
select is(pg_temp.told('f', 'check_in_reminder'), 0::bigint, 'nor someone who has already answered');
select is(
  (select count(*) from public.notifications where type = 'check_in_bad' and created_at = now())
    - 5,
  0::bigint,
  'and not answering tells the adults nothing'
);

-- ---------------------------------------------------------------------------
-- Turning it off, and no longer being an elder of the family
-- ---------------------------------------------------------------------------
set local role authenticated;
select public.stop_daily_check_in(current_setting('test.family_a')::uuid);
reset role;
select is(pg_temp.said('f', 'a'), null, 'the person turns it off, and what they said goes with it');

set local role authenticated;
select public.start_daily_check_in(current_setting('test.family_a')::uuid, 'Europe/Madrid');
select public.leave_family(current_setting('test.family_a')::uuid);
reset role;
select is(
  (select count(*) from public.daily_check_ins where user_id = '00000000-0000-0000-0000-00000000000f'),
  0::bigint,
  'it ends when the person leaves the family'
);

set local role authenticated;
select pg_temp.as_user('a');
select public.set_member_kind(
  current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000d', 'adult'
);
reset role;
select is(
  (select count(*) from public.daily_check_ins
   where user_id = '00000000-0000-0000-0000-00000000000d'
     and family_id = current_setting('test.family_a')::uuid),
  0::bigint,
  'and when they stop being one of its elders'
);
select is(
  (select count(*) from public.daily_check_ins
   where user_id = '00000000-0000-0000-0000-00000000000d'
     and family_id = current_setting('test.family_b')::uuid),
  1::bigint,
  'which changes nothing in their other family'
);

-- What the phone shows names the kind of news, never who or what they said.
select is(
  private.push_text(private.push_topic('check_in_bad'), 'es') || ' | ' ||
  private.push_text(private.push_topic('check_in_reminder'), 'es'),
  'Alguien de quien cuidas no se encuentra bien. | ¿Cómo estás hoy? Cuéntaselo a tu familia.',
  'the phone says there is news, without a name'
);

select * from finish();
rollback;
