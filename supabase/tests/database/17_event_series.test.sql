-- Events that repeat: laying them out, who writes them, one occurrence on its own,
-- and who is in charge when custody is shared.
--
--   Family A: alice (owner), bob (member): adults    vic (viewer): adult who only reads
--             leo (member): child    gran (member): elder
--   Family B: zoe (owner): adult
begin;
select plan(34);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a3', 'alice.ser@example.com', '{"display_name": "Alice"}'),
  ('00000000-0000-0000-0000-0000000000b3', 'bob.ser@example.com', '{"display_name": "Bob"}'),
  ('00000000-0000-0000-0000-0000000000c3', 'vic.ser@example.com', '{"display_name": "Vic"}'),
  ('00000000-0000-0000-0000-0000000000d3', 'gran.ser@example.com', '{"display_name": "Gran"}'),
  ('00000000-0000-0000-0000-0000000000e3', 'leo.ser@example.com', '{"display_name": "Leo"}'),
  ('00000000-0000-0000-0000-0000000000f3', 'zoe.ser@example.com', '{"display_name": "Zoe"}');

create function pg_temp.uid(p_user text)
returns uuid language sql immutable as $$
  select ('00000000-0000-0000-0000-0000000000' || p_user || '3')::uuid;
$$;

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

create function pg_temp.told(p_user text, p_type text)
returns bigint language sql as $$
  select count(*) from public.notifications
  where user_id = pg_temp.uid(p_user) and type = p_type;
$$;

-- Tomorrow by the clock of the series, so that the time of day never matters.
create function pg_temp.tomorrow()
returns date language sql as $$
  select (now() at time zone 'UTC')::date + 1;
$$;

create function pg_temp.family()
returns uuid language sql as $$
  select current_setting('test.family')::uuid;
$$;

-- Saves a series at 10:00 for half an hour, from tomorrow.
create function pg_temp.save(
  p_title text,
  p_weekdays smallint[],
  p_people text[],
  p_carers text[],
  p_charge text default 'chosen',
  p_every integer default 1,
  p_ends_on date default null,
  p_id uuid default null
)
returns uuid language sql as $$
  select public.save_event_series(
    p_id, pg_temp.family(), p_title, null, null, false, '10:00', 30, 'UTC', p_every,
    p_weekdays, pg_temp.tomorrow(), p_ends_on,
    (select coalesce(array_agg(pg_temp.uid(x)), '{}') from unnest(p_people) as x),
    (select coalesce(array_agg(pg_temp.uid(x)), '{}') from unnest(p_carers) as x),
    p_charge
  );
$$;

create function pg_temp.occurrences(p_series text)
returns bigint language sql as $$
  select count(*) from public.events where series_id = current_setting(p_series)::uuid;
$$;

-- Who is in charge of the occurrence of a series on a day counted from tomorrow.
create function pg_temp.carer(p_series text, p_day integer)
returns uuid language sql as $$
  select ep.user_id
  from public.events as e
  join public.event_participants as ep on ep.event_id = e.id and ep.is_responsible
  where e.series_id = current_setting(p_series)::uuid
    and e.series_day = pg_temp.tomorrow() + p_day;
$$;

set local role authenticated;
select pg_temp.as_user('a');
select set_config('test.family', public.create_family('Family A', array['children'])::text, true);
select pg_temp.as_user('f');
select set_config('test.other', public.create_family('Family B')::text, true);
reset role;

insert into public.family_members (family_id, user_id, role, kind) values
  (pg_temp.family(), pg_temp.uid('b'), 'member', 'adult'),
  (pg_temp.family(), pg_temp.uid('c'), 'viewer', 'adult'),
  (pg_temp.family(), pg_temp.uid('d'), 'member', 'elder'),
  (pg_temp.family(), pg_temp.uid('e'), 'member', 'child');
delete from public.notifications;

-- ---------------------------------------------------------------------------
-- Laying a series out
-- ---------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('a');
select set_config(
  'test.daily', pg_temp.save('School pickup', '{0,1,2,3,4,5,6}', '{e}', '{b}')::text, true
);
reset role;
set constraints all immediate;
set constraints all deferred;

select is(pg_temp.occurrences('test.daily'), 56::bigint, 'a series is laid out eight weeks ahead');
select is(
  (select count(*) from public.events as e
   join public.event_participants as ep on ep.event_id = e.id
   where e.series_id = current_setting('test.daily')::uuid
     and ((ep.user_id = pg_temp.uid('e') and not ep.is_responsible)
       or (ep.user_id = pg_temp.uid('b') and ep.is_responsible))
     and ep.attendance_status = 'going'),
  112::bigint, 'each time is for whom it was made, with the chosen adult in charge and going'
);
select is(
  (select min(starts_at) from public.events
   where series_id = current_setting('test.daily')::uuid),
  (pg_temp.tomorrow() + time '10:00') at time zone 'UTC',
  'at the time of the series, by its clock'
);
select is(
  pg_temp.told('b', 'series_added') || '/' || pg_temp.told('e', 'series_added') || '/' ||
  pg_temp.told('a', 'series_added') || '/' || pg_temp.told('c', 'series_added'),
  '1/1/0/0', 'its people are told once about the whole of it'
);
select is(
  (select count(*) from public.notifications where type not in ('series_added')),
  0::bigint, 'and not once per occurrence'
);
select is(
  (select data ->> 'event_id' from public.notifications
   where user_id = pg_temp.uid('b') and type = 'series_added'),
  (select id::text from public.events
   where series_id = current_setting('test.daily')::uuid order by starts_at limit 1),
  'the news leads to the next time it happens'
);

set local role authenticated;
select pg_temp.as_user('a');
select set_config(
  'test.weekly',
  pg_temp.save('Swimming', array[extract(dow from pg_temp.tomorrow())::smallint], '{e}', '{}')::text,
  true
);
select set_config(
  'test.fortnight',
  pg_temp.save(
    'Visit', array[extract(dow from pg_temp.tomorrow())::smallint], '{d}', '{a}', 'chosen', 2
  )::text,
  true
);
select set_config(
  'test.short',
  pg_temp.save(
    'Antibiotic week', '{0,1,2,3,4,5,6}', '{e}', '{a}', 'chosen', 1, pg_temp.tomorrow() + 6
  )::text,
  true
);
reset role;
set constraints all immediate;
set constraints all deferred;

select is(pg_temp.occurrences('test.weekly'), 8::bigint, 'once a week is eight times');
select is(pg_temp.occurrences('test.fortnight'), 4::bigint, 'every other week is four');
select is(pg_temp.occurrences('test.short'), 7::bigint, 'and it stops on its last day');
select is(
  pg_temp.told('b', 'event_needs_carer'), 0::bigint,
  'a series written with nobody in charge does not ask about each time'
);

-- ---------------------------------------------------------------------------
-- Who writes and who reads
-- ---------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('e');
select throws_ok(
  $$ select pg_temp.save('Mine', '{1}', '{e}', '{}') $$, '42501', null, 'a child writes no series'
);
select pg_temp.as_user('c');
select throws_ok(
  $$ select pg_temp.save('Mine', '{1}', '{e}', '{}') $$, '42501', null,
  'nor an adult who only reads'
);
select pg_temp.as_user('f');
select throws_ok(
  $$ select pg_temp.save('Mine', '{1}', '{e}', '{}') $$, '42501', null,
  'nor someone of another family'
);
select pg_temp.as_user('a');
select throws_ok(
  $$ select pg_temp.save('Wrong', '{1}', '{b}', '{}') $$, 'P0001', 'invalid_series',
  'a series is for children and elders'
);
select throws_ok(
  $$ select pg_temp.save('Wrong', '{1}', '{e}', '{d}') $$, 'P0001', 'invalid_series',
  'and adults are in charge of it'
);
select throws_ok(
  $$ select pg_temp.save('Wrong', '{1}', '{e}', '{}', 'custody') $$, 'P0001', 'invalid_series',
  'whoever has the children is in charge only where custody is shared'
);
select pg_temp.as_user('d');
select lives_ok(
  $$ select set_config('test.gran', pg_temp.save('Choir', '{2}', '{d}', '{}')::text, true) $$,
  'an elder writes their own'
);
select throws_ok(
  $$ select pg_temp.save('Mine now', '{2}', '{d}', '{}', 'chosen', 1, null,
       current_setting('test.fortnight')::uuid) $$,
  '42501', null, 'and changes only those'
);
select is(
  (select count(*) from public.event_series), 1::bigint, 'an elder reads the series they wrote'
);
select pg_temp.as_user('c');
select is((select count(*) from public.event_series), 5::bigint, 'the adults read them all');
select pg_temp.as_user('e');
select is((select count(*) from public.event_series), 0::bigint, 'a child reads the events, not the series');
select is(
  (select count(*) from public.events where series_id = current_setting('test.daily')::uuid),
  56::bigint, 'and does see each time they are in'
);
reset role;

-- ---------------------------------------------------------------------------
-- One occurrence on its own
-- ---------------------------------------------------------------------------
select set_config(
  'test.second',
  (select id::text from public.events
   where series_id = current_setting('test.daily')::uuid and series_day = pg_temp.tomorrow() + 1),
  true
);
select set_config(
  'test.third',
  (select id::text from public.events
   where series_id = current_setting('test.daily')::uuid and series_day = pg_temp.tomorrow() + 2),
  true
);
delete from public.notifications;

set local role authenticated;
select pg_temp.as_user('a');
select public.update_event(
  current_setting('test.second')::uuid, 'Pickup at noon', null,
  (pg_temp.tomorrow() + 1 + time '12:00') at time zone 'UTC',
  (pg_temp.tomorrow() + 1 + time '12:30') at time zone 'UTC',
  false, 'UTC', null, array[pg_temp.uid('e'), pg_temp.uid('b')], array[pg_temp.uid('b')]
);
select public.delete_event(current_setting('test.third')::uuid);
select pg_temp.save(
  'Pickup from school', '{0,1,2,3,4,5,6}', '{e}', '{b}', 'chosen', 1, null,
  current_setting('test.daily')::uuid
);
reset role;
set constraints all immediate;
set constraints all deferred;

select is(
  (select title from public.events where id = current_setting('test.second')::uuid),
  'Pickup at noon', 'a time changed on its own stays as it was left when the series changes'
);
select is(
  (select count(*) from public.events
   where series_id = current_setting('test.daily')::uuid and title = 'Pickup from school'),
  54::bigint, 'the others are drawn again'
);
select is(
  (select count(*) from public.events
   where series_id = current_setting('test.daily')::uuid and series_day = pg_temp.tomorrow() + 2),
  0::bigint, 'and one removed on its own does not come back'
);
select is(
  pg_temp.told('b', 'series_changed') || '/' || pg_temp.told('e', 'series_changed'),
  '1/1', 'a change to the series is told once'
);

-- Someone who cannot go one of the times: that one asks the others, like any event.
delete from public.notifications;
select set_config('ounira.quiet_series', '', true);
set local role authenticated;
select pg_temp.as_user('b');
select public.respond_to_event(
  (select id from public.events
   where series_id = current_setting('test.daily')::uuid and series_day = pg_temp.tomorrow() + 4),
  'not_going'
);
reset role;
set constraints all immediate;
set constraints all deferred;
select is(
  pg_temp.told('a', 'event_needs_carer'), 1::bigint,
  'whoever cannot go one of the times leaves that one asking for someone'
);

-- The daily job keeps the distance.
select set_config('ounira.series_writing', 'on', true);
delete from public.events
where series_id = current_setting('test.weekly')::uuid
  and series_day > pg_temp.tomorrow() + 40;
select set_config('ounira.series_writing', 'off', true);
update public.event_series set generated_until = pg_temp.tomorrow() + 40
where id = current_setting('test.weekly')::uuid;
select set_config('request.jwt.claims', '', true);
select private.extend_all_series();
select is(pg_temp.occurrences('test.weekly'), 8::bigint, 'every day the series are laid out further');

-- ---------------------------------------------------------------------------
-- Whoever has the children that day
-- ---------------------------------------------------------------------------
update public.families set cares_for = array['children', 'shared_custody']
where id = pg_temp.family();
set local role authenticated;
select pg_temp.as_user('a');
select public.save_custody(
  pg_temp.family(), pg_temp.tomorrow(), 1,
  array[pg_temp.uid('a'), pg_temp.uid('b'), pg_temp.uid('a'), pg_temp.uid('b'),
        pg_temp.uid('a'), pg_temp.uid('b'), null],
  'UTC'
);
select set_config(
  'test.custody', pg_temp.save('To school', '{0,1,2,3,4,5,6}', '{e}', '{}', 'custody')::text, true
);
reset role;
select is(
  array[
    pg_temp.carer('test.custody', 0), pg_temp.carer('test.custody', 1),
    pg_temp.carer('test.custody', 6), pg_temp.carer('test.custody', 7)
  ],
  array[pg_temp.uid('a'), pg_temp.uid('b'), null, pg_temp.uid('a')],
  'each time is in the charge of whoever has the children that day'
);
select is(
  pg_temp.told('b', 'series_added'), 1::bigint, 'the adults who may have it are told of the series'
);

-- Bob cannot on his first day and alice takes it; then the first day of the week
-- moves to bob.
delete from public.notifications;
set local role authenticated;
select pg_temp.as_user('b');
select public.respond_to_event(
  (select id from public.events
   where series_id = current_setting('test.custody')::uuid and series_day = pg_temp.tomorrow() + 1),
  'not_going'
);
select pg_temp.as_user('a');
select public.take_event_charge(
  (select id from public.events
   where series_id = current_setting('test.custody')::uuid and series_day = pg_temp.tomorrow() + 1)
);
select public.save_custody(
  pg_temp.family(), pg_temp.tomorrow(), 1,
  array[pg_temp.uid('b'), pg_temp.uid('b'), pg_temp.uid('a'), pg_temp.uid('b'),
        pg_temp.uid('a'), pg_temp.uid('b'), null],
  'UTC'
);
reset role;
delete from public.notifications where type <> 'event_needs_carer';
set constraints all immediate;
set constraints all deferred;
select is(
  array[
    pg_temp.carer('test.custody', 0), pg_temp.carer('test.custody', 7),
    pg_temp.carer('test.custody', 1), pg_temp.carer('test.custody', 2)
  ],
  array[pg_temp.uid('b'), pg_temp.uid('b'), pg_temp.uid('a'), pg_temp.uid('a')],
  'when custody changes, the times of the days that changed follow it, and the rest are left'
);
select is(
  (select count(*) from public.notifications where type = 'event_needs_carer'),
  0::bigint, 'without asking about each of them'
);

-- ---------------------------------------------------------------------------
-- Removing a series
-- ---------------------------------------------------------------------------
delete from public.notifications;
set local role authenticated;
select pg_temp.as_user('a');
select public.delete_event_series(current_setting('test.daily')::uuid);
reset role;
select is(
  (select count(*) || '/' || count(*) filter (where id = current_setting('test.second')::uuid)
   from public.events where title in ('Pickup from school', 'Pickup at noon')),
  '1/1', 'removing a series removes what was to come, and leaves the time changed on its own'
);
select is(
  pg_temp.told('b', 'series_cancelled') || '/' || pg_temp.told('e', 'series_cancelled') || '/' ||
  (select count(*) from public.notifications where type = 'event_cancelled'),
  '1/1/0', 'and its people are told once'
);

select * from finish();
rollback;
