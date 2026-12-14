-- Medication: who writes a medicine, who reads it, who answers, and who is told what.
-- An elder is told and answers for themselves; a child's medicine is the adults' to give.
--
--   Family A: alice (owner), bob (member): adults    vic (viewer): adult who only reads
--             gran (member): elder   nana (member): elder   leo (member): child
--   Family B: zoe (owner): adult
begin;
select plan(62);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.com', '{"display_name": "Alice"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.com', '{"display_name": "Bob"}'),
  ('00000000-0000-0000-0000-00000000000c', 'vic.med@example.com', '{"display_name": "Vic"}'),
  ('00000000-0000-0000-0000-00000000000d', 'gran@example.com', '{"display_name": "Gran"}'),
  ('00000000-0000-0000-0000-00000000000e', 'leo.med@example.com', '{"display_name": "Leo"}'),
  ('00000000-0000-0000-0000-00000000000f', 'nana.med@example.com', '{"display_name": "Nana"}'),
  ('00000000-0000-0000-0000-000000000010', 'zoe.med@example.com', '{"display_name": "Zoe"}');

set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select set_config('test.family_a', public.create_family('Family A')::text, true);
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-000000000010", "role": "authenticated"}';
select set_config('test.family_b', public.create_family('Family B')::text, true);

reset role;
insert into public.family_members (family_id, user_id, role, kind) values
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000b', 'member', 'adult'),
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000c', 'viewer', 'adult'),
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000d', 'member', 'elder'),
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000f', 'member', 'elder'),
  (current_setting('test.family_a')::uuid, '00000000-0000-0000-0000-00000000000e', 'member', 'child');
-- Whatever a local database already holds is set aside until the rollback.
delete from public.notifications;
delete from public.medication_intakes;
delete from public.medications;

create function pg_temp.uid(p_user text)
returns uuid language sql as $$
  select lpad(p_user, 36, '00000000-0000-0000-0000-000000000000')::uuid;
$$;

-- Whoever is calling from here on.
create function pg_temp.as_user(p_user text)
returns void language plpgsql as $$
begin
  perform set_config(
    'request.jwt.claims',
    format('{"sub": "%s", "role": "authenticated"}', pg_temp.uid(p_user)),
    true
  );
end;
$$;

-- How many times a person was told one kind of thing. Read as the database owner.
create function pg_temp.told(p_user text, p_type text)
returns bigint language sql as $$
  select count(*) from public.notifications
  where user_id = pg_temp.uid(p_user) and type = p_type;
$$;

-- A time of day a few minutes from now, to the minute, by the clock of UTC.
create function pg_temp.soon(p_minutes integer)
returns time language sql as $$
  select date_trunc('minute', (now() at time zone 'UTC')::time + make_interval(mins => p_minutes));
$$;

-- ---------------------------------------------------------------------------
-- Writing a medicine
-- ---------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('a');
select lives_ok(
  $$ select set_config('test.sintrom', public.save_medication(
       null, current_setting('test.family_a')::uuid, pg_temp.uid('d'),
       '  Sintrom ', '1 pill', array[pg_temp.soon(5), pg_temp.soon(5), pg_temp.soon(65)],
       '{0,1,2,3,4,5,6}', 'UTC')::text, true) $$,
  'an adult of the family writes down a medicine for an elder'
);
select pg_temp.as_user('b');
select lives_ok(
  $$ select set_config('test.syrup', public.save_medication(
       null, current_setting('test.family_a')::uuid, pg_temp.uid('e'),
       'Syrup', '5 ml', array[pg_temp.soon(5)], '{0,1,2,3,4,5,6}', 'Not/AZone')::text, true) $$,
  'another adult writes one for a child'
);
select lives_ok(
  $$ select set_config('test.omeprazole', public.save_medication(
       null, current_setting('test.family_a')::uuid, pg_temp.uid('d'),
       'Omeprazole', '1 capsule', array[pg_temp.soon(5)], '{0,1,2,3,4,5,6}', 'UTC')::text, true) $$,
  'and a second one for the elder, at the same time as the first'
);

select throws_ok(
  $$ select public.save_medication(null, current_setting('test.family_a')::uuid, pg_temp.uid('a'),
       'Aspirin', '1', array['09:00'::time], '{1}', 'UTC') $$,
  '42501', null, 'a medicine is not written for an adult'
);
select throws_ok(
  $$ select public.save_medication(null, current_setting('test.family_a')::uuid, pg_temp.uid('d'),
       ' ', '1', array['09:00'::time], '{1}', 'UTC') $$,
  'P0001', 'invalid_medication', 'it needs a name'
);
select throws_ok(
  $$ select public.save_medication(null, current_setting('test.family_a')::uuid, pg_temp.uid('d'),
       'Aspirin', '1', array[]::time[], '{1}', 'UTC') $$,
  'P0001', 'invalid_medication', 'and at least one time'
);
select pg_temp.as_user('c');
select throws_ok(
  $$ select public.save_medication(null, current_setting('test.family_a')::uuid, pg_temp.uid('d'),
       'Aspirin', '1', array['09:00'::time], '{1}', 'UTC') $$,
  '42501', null, 'an adult who only reads cannot write a medicine'
);
select pg_temp.as_user('d');
select throws_ok(
  $$ select public.save_medication(null, current_setting('test.family_a')::uuid, pg_temp.uid('d'),
       'Aspirin', '1', array['09:00'::time], '{1}', 'UTC') $$,
  '42501', null, 'nor the elder'
);
select pg_temp.as_user('e');
select throws_ok(
  $$ select public.delete_medication(current_setting('test.syrup')::uuid) $$,
  '42501', null, 'a child cannot delete their own medicine'
);
select pg_temp.as_user('10');
select throws_ok(
  $$ select public.save_medication(null, current_setting('test.family_a')::uuid, pg_temp.uid('d'),
       'Aspirin', '1', array['09:00'::time], '{1}', 'UTC') $$,
  '42501', null, 'nor an adult of another family'
);
select throws_ok(
  $$ select public.save_medication(current_setting('test.sintrom')::uuid,
       current_setting('test.family_b')::uuid, pg_temp.uid('d'),
       'Poison', '1', array['09:00'::time], '{1}', 'UTC') $$,
  'P0002', null, 'who cannot change it by naming their own family either'
);
select throws_ok(
  $$ insert into public.medications (family_id, user_id, name, dose, times)
     values (current_setting('test.family_b')::uuid, pg_temp.uid('10'), 'X', '1', '{09:00}') $$,
  '42501', null, 'and nothing is written past the functions'
);

reset role;
select is(
  (select name || ' / ' || cardinality(times) || ' / ' || timezone
   from public.medications where id = current_setting('test.sintrom')::uuid),
  'Sintrom / 2 / UTC',
  'the name is trimmed and a time given twice is kept once'
);
select is(
  (select timezone from public.medications where id = current_setting('test.syrup')::uuid),
  'UTC', 'a clock the database does not know is taken as UTC'
);

-- ---------------------------------------------------------------------------
-- Reading
-- ---------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('b');
select is((select count(*) from public.medications), 3::bigint, 'an adult reads the family''s medicines');
select pg_temp.as_user('c');
select is((select count(*) from public.medications), 3::bigint, 'also one who only reads');
select pg_temp.as_user('d');
select is((select count(*) from public.medications), 2::bigint, 'an elder reads their own');
select pg_temp.as_user('f');
select is(
  (select count(*) from public.medications) + (select count(*) from public.medication_intakes),
  0::bigint, 'another elder reads nothing'
);
select pg_temp.as_user('e');
select is((select count(*) from public.medications), 1::bigint, 'a child reads their own and no one else''s');
select pg_temp.as_user('10');
select is(
  (select count(*) from public.medications) + (select count(*) from public.medication_intakes),
  0::bigint, 'another family reads nothing'
);
set local role anon;
select throws_ok(
  $$ select count(*) from public.medications $$, '42501', null, 'someone not signed in reads nothing'
);

-- ---------------------------------------------------------------------------
-- The times a person is asked about
-- ---------------------------------------------------------------------------
reset role;
select is(
  (select jsonb_agg(item ->> 'name' order by item ->> 'name')
   from public.medication_intakes as i, jsonb_array_elements(i.items) as item
   where i.user_id = pg_temp.uid('d')
     and i.due_at = (select min(due_at) from public.medication_intakes where user_id = pg_temp.uid('d'))),
  '["Omeprazole", "Sintrom"]'::jsonb,
  'medicines due at the same time are one moment, asked about once'
);
select is(
  (select count(*) from public.medication_intakes
   where user_id = pg_temp.uid('d') and due_at <= now() + interval '2 hours'),
  2::bigint, 'and each other time of the day is its own'
);
select is(private.tend_medication(), 0, 'nobody is told before it is time');

set local role authenticated;
select pg_temp.as_user('d');
select throws_ok(
  $$ select public.answer_intake(
       (select id from public.medication_intakes order by due_at desc limit 1), 'taken') $$,
  '42501', null, 'and an intake far ahead cannot be answered yet'
);

-- The first time arrives.
reset role;
update public.medication_intakes set due_at = now() - interval '1 minute'
where due_at <= now() + interval '10 minutes';
select set_config('test.gran_intake',
  (select id::text from public.medication_intakes
   where user_id = pg_temp.uid('d') and due_at < now()), true);
select set_config('test.leo_intake',
  (select id::text from public.medication_intakes
   where user_id = pg_temp.uid('e') and due_at < now()), true);

select is(private.tend_medication(), 2, 'when it is time, it is announced, once for each person');
select is(
  (select data - 'intake_id' - 'starts_at' from public.notifications
   where user_id = pg_temp.uid('d') and type = 'intake_due'),
  '{"count": 2}'::jsonb, 'an elder is told once for everything due at that time'
);
select is(
  (select data ->> 'title' || ' for ' || (data ->> 'name') from public.notifications
   where user_id = pg_temp.uid('a') and type = 'intake_due_child'),
  'Syrup for Leo', 'for a child it is the adults who are told, with whose and which'
);
select is(
  pg_temp.told('b', 'intake_due_child') || '/' || pg_temp.told('e', 'intake_due_child') || '/' ||
  pg_temp.told('e', 'intake_due') || '/' || pg_temp.told('d', 'intake_due_child'),
  '1/0/0/0', 'every adult of the family, and not the child nor an elder'
);
select is(private.tend_medication(), 0, 'and not told again');
select is(
  (select count(*) from public.notifications where type not in ('intake_due', 'intake_due_child')),
  0::bigint, 'nobody hears anything else while there is still time to answer'
);

-- ---------------------------------------------------------------------------
-- Answering
-- ---------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('a');
select throws_ok(
  $$ select public.answer_intake(current_setting('test.gran_intake')::uuid, 'taken') $$,
  '42501', null, 'an adult cannot answer for an elder'
);
select pg_temp.as_user('e');
select throws_ok(
  $$ select public.answer_intake(current_setting('test.leo_intake')::uuid, 'taken') $$,
  '42501', null, 'and a child does not answer for themselves'
);
select pg_temp.as_user('d');
select throws_ok(
  $$ select public.answer_intake(current_setting('test.gran_intake')::uuid, 'maybe') $$,
  'P0001', 'invalid_answer', 'the answer is yes or no'
);
select lives_ok(
  $$ select public.answer_intake(current_setting('test.gran_intake')::uuid, 'skipped') $$,
  'the person says they have not taken it'
);
reset role;
select is(
  pg_temp.told('a', 'intake_skipped') || '/' || pg_temp.told('b', 'intake_skipped') || '/' ||
  pg_temp.told('c', 'intake_skipped') || '/' || pg_temp.told('f', 'intake_skipped') || '/' ||
  pg_temp.told('10', 'intake_skipped'),
  '1/1/1/0/0',
  'the adults of the family are told, and nobody else'
);

set local role authenticated;
select public.answer_intake(current_setting('test.gran_intake')::uuid, 'taken');
reset role;
select is(
  (select count(*) from public.notifications where type = 'intake_skipped'),
  0::bigint, 'when the person then takes it, the news nobody has read yet is taken back'
);

-- Leo says nothing for an hour.
update public.medication_intakes set due_at = now() - interval '61 minutes'
where id = current_setting('test.leo_intake')::uuid;
select private.tend_medication();
select is(
  pg_temp.told('a', 'intake_unconfirmed') || '/' || pg_temp.told('e', 'intake_unconfirmed'),
  '1/0', 'an intake nobody answered within the hour is told to the adults'
);
select private.tend_medication();
select is(pg_temp.told('a', 'intake_unconfirmed'), 1::bigint, 'once');

-- An adult answers for the child.
set local role authenticated;
select pg_temp.as_user('b');
select lives_ok(
  $$ select public.answer_intake(current_setting('test.leo_intake')::uuid, 'skipped') $$,
  'an adult says the child has not taken it'
);
reset role;
select is(
  (select data ->> 'actor_name' || ' about ' || (data ->> 'name') from public.notifications
   where user_id = pg_temp.uid('a') and type = 'intake_skipped')
    || ' / ' || pg_temp.told('b', 'intake_skipped'),
  'Bob about Leo / 0', 'the other adults are told who said so, and the one who said it is not'
);
set local role authenticated;
select pg_temp.as_user('a');
select public.answer_intake(current_setting('test.leo_intake')::uuid, 'taken');
reset role;
select is(
  (select count(*) from public.notifications
   where type in ('intake_due_child', 'intake_skipped', 'intake_unconfirmed')
     and data ->> 'intake_id' = current_setting('test.leo_intake')),
  0::bigint, 'once an adult says it was taken, what nobody has read about it is taken back'
);

-- ---------------------------------------------------------------------------
-- Running out
-- ---------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('f');
select throws_ok(
  $$ select public.set_medication_stock(current_setting('test.sintrom')::uuid, true) $$,
  '42501', null, 'someone else cannot say a person''s medicine has run out'
);
select pg_temp.as_user('e');
select throws_ok(
  $$ select public.set_medication_stock(current_setting('test.syrup')::uuid, true) $$,
  '42501', null, 'a child does not say it either: the adults do'
);
select pg_temp.as_user('d');
select lives_ok(
  $$ select public.set_medication_stock(current_setting('test.sintrom')::uuid, true) $$,
  'an elder says a medicine of theirs has run out'
);
reset role;
select is(
  (select data ->> 'title' from public.notifications
   where user_id = pg_temp.uid('b') and type = 'medication_ran_out'),
  'Sintrom', 'the adults are told which'
);

-- Something to buy. It is mid-morning where the medicines were written, and they ran
-- out yesterday: the elder's own, and the child's, which an adult marked.
set local role authenticated;
select pg_temp.as_user('b');
select public.set_medication_stock(current_setting('test.syrup')::uuid, true);
reset role;
-- The schedule runs as nobody: no adult is left out for having been the one to say it.
select set_config('request.jwt.claims', '', true);
select is(private.tend_medication(), 0, 'nobody is reminded to buy what ran out a moment ago');
update public.medications
set out_of_stock_at = now() - interval '1 day',
    timezone = (
      select tz.name from pg_catalog.pg_timezone_names as tz
      where tz.name like 'Etc/GMT%' and extract(hour from now() at time zone tz.name) = 10
      order by tz.name limit 1
    )
where out_of_stock_at is not null;
select private.tend_medication();
select is(
  (select data from public.notifications
   where user_id = pg_temp.uid('d') and type = 'medication_buy'),
  jsonb_build_object('about', pg_temp.uid('d'), 'count', 1, 'title', 'Sintrom'),
  'an elder is reminded to buy what they have run out of'
);
select is(
  pg_temp.told('a', 'medication_buy') || '/' || pg_temp.told('b', 'medication_buy') || '/' ||
  pg_temp.told('e', 'medication_buy') || '/' ||
  (select data ->> 'name' from public.notifications
   where user_id = pg_temp.uid('a') and type = 'medication_buy'),
  '1/1/0/Leo', 'for a child it is the adults who are reminded, and only about the child'
);
select private.tend_medication();
select is(
  (select count(*) from public.notifications where type = 'medication_buy'),
  4::bigint, 'once a day'
);

-- The elder has bought it.
set local role authenticated;
select pg_temp.as_user('e');
select throws_ok(
  $$ select public.set_medication_stock(current_setting('test.syrup')::uuid, false) $$,
  '42501', null, 'a child does not say there is some again either'
);
select pg_temp.as_user('d');
select lives_ok(
  $$ select public.set_medication_stock(current_setting('test.sintrom')::uuid, false) $$,
  'an elder says they have their medicine again'
);
reset role;
select is(
  (select count(*) from public.notifications
   where type = 'medication_ran_out' and data ->> 'title' = 'Sintrom')
    + pg_temp.told('d', 'medication_buy')
    + (select count(*) from public.medications
       where id = current_setting('test.sintrom')::uuid and out_of_stock_at is not null),
  0::bigint, 'the reminder goes, and so does the news that it had run out'
);
select is(
  (select data ->> 'name' || ' has ' || (data ->> 'title') from public.notifications
   where user_id = pg_temp.uid('a') and type = 'medication_restocked'),
  'Gran has Sintrom', 'and the adults hear that there is some again'
);
set local role authenticated;
select pg_temp.as_user('b');
select public.set_medication_stock(current_setting('test.syrup')::uuid, false);
reset role;

-- ---------------------------------------------------------------------------
-- What is kept, and when it ends
-- ---------------------------------------------------------------------------
update public.medication_intakes set due_at = now() - interval '49 hours'
where id = current_setting('test.gran_intake')::uuid;
select private.tend_medication();
select is(
  (select count(*) from public.medication_intakes where id = current_setting('test.gran_intake')::uuid),
  0::bigint, 'what was taken is deleted after two days'
);

-- A medicine taken until a day: nothing is asked after it, and it goes two days later.
set local role authenticated;
select pg_temp.as_user('a');
select throws_ok(
  $$ select public.save_medication(null, current_setting('test.family_a')::uuid, pg_temp.uid('d'),
       'Antibiotic', '1 pill', array['00:00'::time, '12:00'::time], '{0,1,2,3,4,5,6}', 'UTC',
       (now() at time zone 'UTC')::date - 1) $$,
  'P0001', 'invalid_medication', 'a medicine is not written down to have ended already'
);
select lives_ok(
  $$ select set_config('test.antibiotic', public.save_medication(
       null, current_setting('test.family_a')::uuid, pg_temp.uid('d'),
       'Antibiotic', '1 pill', array['00:00'::time, '12:00'::time], '{0,1,2,3,4,5,6}', 'UTC',
       (now() at time zone 'UTC')::date)::text, true) $$,
  'an adult says until which day a medicine is taken'
);
create function pg_temp.antibiotic_tomorrow()
returns bigint language sql as $$
  select count(*) from public.medication_intakes as i
  where i.user_id = pg_temp.uid('d')
    and i.items @> jsonb_build_array(
      jsonb_build_object('id', current_setting('test.antibiotic'))
    )
    and (i.due_at at time zone 'UTC')::date > (now() at time zone 'UTC')::date;
$$;
reset role;
select is(pg_temp.antibiotic_tomorrow(), 0::bigint, 'nothing is asked after its last day');
set local role authenticated;
select public.save_medication(
  current_setting('test.antibiotic')::uuid, current_setting('test.family_a')::uuid,
  pg_temp.uid('d'), 'Antibiotic', '1 pill', array['00:00'::time, '12:00'::time],
  '{0,1,2,3,4,5,6}', 'UTC', null);
reset role;
select ok(pg_temp.antibiotic_tomorrow() > 0, 'a medicine with no end goes on being asked');
update public.medications set ends_on = (now() at time zone 'UTC')::date - 3
where id = current_setting('test.antibiotic')::uuid;
select private.tend_medication();
select is(
  (select count(*) from public.medications where id = current_setting('test.antibiotic')::uuid),
  0::bigint, 'a medicine is removed two days after its last day'
);

set local role authenticated;
select pg_temp.as_user('a');
select public.set_member_kind(current_setting('test.family_a')::uuid, pg_temp.uid('d'), 'adult');
reset role;
select is(
  (select count(*) from public.medications where user_id = pg_temp.uid('d'))
    + (select count(*) from public.medication_intakes where user_id = pg_temp.uid('d')),
  0::bigint, 'the medicines of someone who becomes an adult of the family go'
);

-- What the phone shows names the kind of news, never the medicine or the person.
select is(
  private.push_text(private.push_topic('intake_due'), 'es') || ' | ' ||
  private.push_text(private.push_topic('intake_skipped'), 'es'),
  'Es hora de tu medicación. | Hay novedades sobre la medicación de alguien de quien cuidas.',
  'the phone says there is news, without a name'
);

select * from finish();
rollback;
