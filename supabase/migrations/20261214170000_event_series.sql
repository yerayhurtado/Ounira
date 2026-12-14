-- Events that repeat. Decided 2026-12-14.
--
-- Picking the children up from school every Tuesday, a weekly visit, an activity every
-- other week. A repeating event is written once, as a series: what it is, at what time,
-- on which days of the week, every week or every other week, and until when.
--
-- Each time it happens is an ordinary event, laid out ahead from the series and tied
-- to it. So everything an event already does holds for each of them without a second
-- set of rules: who sees it, who is in charge, the answer, the reminder. Fifty-six days
-- are laid out, and a daily job keeps that distance.
--
-- Who is in charge each time is either the adults chosen for the series, or, in a
-- family that shares custody, whoever has the children that day. That is how the
-- reminder of "pick up from school" reaches the right adult. When custody changes, the
-- occurrences still to come follow it.
--
-- People are told once about a series (added, changed, removed), never once per
-- occurrence. An adult put in charge of a series is taken to be going each time and
-- says so when they cannot, which asks the others as for any event.
--
-- One occurrence can be changed or removed on its own: it then stands apart, and
-- redrawing the series neither rewrites it nor brings it back. Changing the series
-- redraws the occurrences still to come; those already past are left as they were.

create table public.event_series (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null,
  title text not null,
  description text,
  location_label text,
  all_day boolean not null default false,
  -- By the clock of `timezone`.
  start_time time not null default '09:00',
  duration_minutes integer not null default 60,
  timezone text not null default 'UTC',
  -- Every week, or every other week counted from the week of `starts_on`.
  every_weeks smallint not null default 1,
  -- The days of the week it happens on: 0 is Sunday.
  weekdays smallint[] not null,
  starts_on date not null,
  -- The last day it can happen. Null: until someone removes it.
  ends_on date,
  -- Whose it is: children and elders of the family.
  participant_ids uuid[] not null default '{}',
  -- The adults in charge every time, when `charge` is 'chosen'.
  responsible_ids uuid[] not null default '{}',
  -- 'custody': whoever has the children that day.
  charge text not null default 'chosen',
  -- The last day laid out as events.
  generated_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint event_series_title_valid check (
    title = btrim(title) and char_length(title) between 1 and 120
  ),
  constraint event_series_description_valid check (
    description is null or char_length(description) between 1 and 2000
  ),
  constraint event_series_location_valid check (
    location_label is null or char_length(location_label) between 1 and 200
  ),
  constraint event_series_duration_valid check (duration_minutes between 1 and 1440),
  constraint event_series_every_valid check (every_weeks in (1, 2)),
  constraint event_series_weekdays_valid check (
    cardinality(weekdays) between 1 and 7 and weekdays <@ '{0,1,2,3,4,5,6}'::smallint[]
  ),
  constraint event_series_ends_after_start check (ends_on is null or ends_on >= starts_on),
  constraint event_series_charge_valid check (charge in ('chosen', 'custody'))
);

comment on table public.event_series is
  'An event that repeats on days of the week. Its occurrences are rows of events tied to it.';

create index event_series_family_idx on public.event_series (family_id);

create trigger event_series_set_updated_at
before update on public.event_series
for each row execute function private.set_updated_at();

alter table public.events
  add column series_id uuid references public.event_series (id) on delete set null,
  -- The day of the series this occurrence stands for, by the series' clock.
  add column series_day date,
  -- Changed on its own: redrawing the series leaves it alone.
  add column series_detached boolean not null default false,
  add constraint events_series_day_once unique (series_id, series_day);

-- The days of a series that were removed on their own, so that they do not come back.
create table private.event_series_skips (
  series_id uuid not null references public.event_series (id) on delete cascade,
  day date not null,
  primary key (series_id, day)
);

alter table public.event_series enable row level security;

revoke all on public.event_series from anon, authenticated;
grant select on public.event_series to authenticated;

-- The adults see the family's calendar; whoever wrote a series reads their own.
create policy "Adults read the series of their families, and authors their own"
on public.event_series for select
to authenticated
using ((select private.is_family_adult(family_id)) or created_by = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- News: once about the whole of it
-- ---------------------------------------------------------------------------
alter table public.notifications drop constraint notifications_type_valid;
alter table public.notifications add constraint notifications_type_valid check (
  type in (
    'event_added', 'event_assigned', 'event_needs_carer',
    'event_changed', 'event_cancelled', 'event_reminder',
    'event_response', 'event_charge_taken',
    'series_added', 'series_changed', 'series_cancelled',
    'location_started', 'location_paused', 'location_resumed',
    'check_in_bad', 'check_in_reminder',
    'intake_due', 'intake_due_child', 'intake_skipped', 'intake_unconfirmed',
    'medication_ran_out', 'medication_buy', 'medication_restocked',
    'member_joined', 'role_changed', 'kind_changed', 'custody_changed'
  )
);

create or replace function private.notification_category(p_type text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_type in (
      'event_added', 'event_assigned', 'event_needs_carer',
      'event_changed', 'event_cancelled', 'event_reminder',
      'series_added', 'series_changed', 'series_cancelled'
    ) then 'events'
    when p_type in ('event_response', 'event_charge_taken') then 'responses'
    when p_type in ('location_started', 'location_paused', 'location_resumed') then 'location'
    when p_type in ('check_in_bad', 'check_in_reminder') then 'wellbeing'
    when p_type in (
      'intake_due', 'intake_due_child', 'intake_skipped', 'intake_unconfirmed',
      'medication_ran_out', 'medication_buy', 'medication_restocked'
    ) then 'medication'
    else 'family'
  end;
$$;

create or replace function private.notify(
  p_user_id uuid,
  p_family_id uuid,
  p_type text,
  p_data jsonb,
  -- False when the person's phone already says it on its own: the news is still kept.
  p_push boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_category text := private.notification_category(p_type);
  v_preferences public.notification_preferences;
  v_wanted boolean;
  v_id uuid;
  v_locale text;
  v_tokens jsonb;
  v_kind text;
begin
  if p_user_id is null then
    return;
  end if;

  -- While the occurrences of a repeating event are laid out or redrawn, each of them
  -- is not news: the people are told once, about the whole of it.
  if current_setting('ounira.quiet', true) = 'on' and v_category in ('events', 'responses') then
    return;
  end if;

  -- News follows what a person is in the family. A child or an elder hears about the
  -- events they are in, and about a change to their own role or kind, which is about
  -- them; an elder, who can write events, also about the answers to them. Where people
  -- are is the adults' concern, and how the elders are is between them and the adults.
  -- A child's medicine is the adults' to give, so its news is theirs.
  select fm.kind into v_kind
  from public.family_members as fm
  where fm.family_id = p_family_id and fm.user_id = p_user_id;

  if (v_kind = 'child' and v_category in ('responses', 'location', 'wellbeing', 'medication'))
    or (v_kind = 'elder' and v_category = 'location') then
    return;
  end if;

  select * into v_preferences
  from public.notification_preferences as np
  where np.user_id = p_user_id;

  v_wanted := case v_category
    when 'events' then coalesce(v_preferences.events, true)
    when 'responses' then coalesce(v_preferences.responses, true)
    when 'location' then coalesce(v_preferences.location, true)
    when 'wellbeing' then coalesce(v_preferences.wellbeing, true)
    when 'medication' then coalesce(v_preferences.medication, true)
    else coalesce(v_preferences.family, true)
  end;
  if not v_wanted then
    return;
  end if;

  delete from public.notifications as n
  where n.user_id = p_user_id and n.created_at < now() - interval '90 days';

  insert into public.notifications (user_id, family_id, type, data)
  values (p_user_id, p_family_id, p_type, coalesce(p_data, '{}'::jsonb))
  returning id into v_id;

  if not p_push or not coalesce(v_preferences.push, true) then
    return;
  end if;

  begin
    select p.locale into v_locale from public.profiles as p where p.id = p_user_id;

    select jsonb_agg(
      jsonb_build_object(
        'to', pt.token,
        'title', 'Ounira',
        'body', private.push_text(private.push_topic(p_type), v_locale),
        'sound', 'default',
        'channelId', 'default',
        'data', jsonb_build_object('notification_id', v_id, 'type', p_type)
      )
    )
    into v_tokens
    from public.push_tokens as pt
    where pt.user_id = p_user_id;

    if v_tokens is not null then
      perform net.http_post(
        url := 'https://exp.host/--/api/v2/push/send',
        body := v_tokens,
        headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb
      );
    end if;
  exception when others then
    null;
  end;
end;
$$;

-- Who is in charge of an occurrence is asked of the adults when somebody gives it up,
-- as for any event. Not while the series itself is being laid out or redrawn, or while
-- custody moves it from one adult to another: that is one piece of news, already told.
-- The question is asked at the end of the transaction, so the series written in it are
-- remembered until then.
create function private.hush_series(p_series_id uuid)
returns void
language sql
set search_path = ''
as $$
  select set_config(
    'ounira.quiet_series',
    coalesce(current_setting('ounira.quiet_series', true), '') || ' ' || p_series_id::text,
    true
  );
$$;

revoke all on function private.hush_series(uuid) from public;

create or replace function private.ask_adults_to_take(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_event public.events;
  v_person uuid;
begin
  select * into v_event from public.events as e where e.id = p_event_id;

  if v_event.series_id is not null and position(
    v_event.series_id::text in coalesce(current_setting('ounira.quiet_series', true), '')
  ) > 0 then
    return;
  end if;

  if v_event.id is null
    or v_event.ends_at <= now()
    or exists (
      select 1 from public.event_participants as ep
      where ep.event_id = p_event_id and ep.is_responsible
    )
  then
    return;
  end if;

  for v_person in
    select fm.user_id
    from public.family_members as fm
    where fm.family_id = v_event.family_id
      and fm.kind = 'adult'
      and fm.role in ('owner', 'admin', 'member')
      and fm.user_id is distinct from v_actor
      -- Several people leaving the event in one change is one question, not several.
      and not exists (
        select 1 from public.notifications as n
        where n.user_id = fm.user_id
          and n.type = 'event_needs_carer'
          and n.data ->> 'event_id' = v_event.id::text
          and n.created_at = now()
      )
  loop
    perform private.notify(
      v_person, v_event.family_id, 'event_needs_carer', private.event_facts(v_event)
    );
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- One occurrence on its own
-- ---------------------------------------------------------------------------
create function private.keep_occurrence_apart()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_setting('ounira.series_writing', true) = 'on' then
    return coalesce(new, old);
  end if;

  if tg_op = 'UPDATE' then
    if new.series_id is not null and (
      new.title is distinct from old.title
      or new.description is distinct from old.description
      or new.starts_at is distinct from old.starts_at
      or new.ends_at is distinct from old.ends_at
      or new.all_day is distinct from old.all_day
      or new.location_label is distinct from old.location_label
    ) then
      new.series_detached := true;
    end if;
    return new;
  end if;

  -- Removed on its own: that day of the series stays empty.
  if old.series_id is not null and old.series_day is not null then
    insert into private.event_series_skips (series_id, day)
    select old.series_id, old.series_day
    where exists (select 1 from public.event_series as s where s.id = old.series_id)
    on conflict do nothing;
  end if;
  return old;
end;
$$;

revoke all on function private.keep_occurrence_apart() from public;

create trigger events_keep_occurrence_apart
before update or delete on public.events
for each row execute function private.keep_occurrence_apart();

-- ---------------------------------------------------------------------------
-- Laying a series out as events
-- ---------------------------------------------------------------------------
create function private.lay_out_series(p_series_id uuid, p_until date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_series public.event_series;
  v_today date;
  v_anchor date;
  v_until date;
  v_day date;
  v_starts timestamptz;
  v_ends timestamptz;
  v_event uuid;
  v_people uuid[];
  v_carers uuid[];
  v_made integer := 0;
begin
  select * into v_series from public.event_series as s where s.id = p_series_id for update;
  if v_series.id is null then
    return 0;
  end if;

  v_today := (now() at time zone v_series.timezone)::date;
  -- The Monday of the week the series starts in: every other week is counted from it.
  v_anchor := v_series.starts_on - (extract(isodow from v_series.starts_on)::integer - 1);
  v_until := least(p_until, coalesce(v_series.ends_on, p_until));

  perform private.hush_series(v_series.id);
  perform set_config('ounira.quiet', 'on', true);
  perform set_config('ounira.series_writing', 'on', true);

  for v_day in
    select d::date
    from generate_series(
      greatest(v_series.starts_on, v_today)::timestamp, v_until::timestamp, interval '1 day'
    ) as d
    where extract(dow from d)::smallint = any (v_series.weekdays)
      and ((d::date - v_anchor) / 7) % v_series.every_weeks = 0
      and not exists (
        select 1 from private.event_series_skips as sk
        where sk.series_id = v_series.id and sk.day = d::date
      )
      and not exists (
        select 1 from public.events as e
        where e.series_id = v_series.id and e.series_day = d::date
      )
  loop
    if v_series.all_day then
      v_starts := v_day::timestamp at time zone 'UTC';
      v_ends := v_starts + interval '1 day';
    else
      v_starts := (v_day + v_series.start_time) at time zone v_series.timezone;
      v_ends := v_starts + make_interval(mins => v_series.duration_minutes);
    end if;
    -- What has already begun today is not laid out after the fact.
    continue when v_ends <= now();

    insert into public.events (
      family_id, created_by, title, description, starts_at, ends_at, all_day, timezone,
      location_label, series_id, series_day
    )
    values (
      v_series.family_id, v_series.created_by, v_series.title, v_series.description,
      v_starts, v_ends, v_series.all_day, v_series.timezone, v_series.location_label,
      v_series.id, v_day
    )
    returning id into v_event;

    -- Only who is still in the family, each on their side of the event.
    select coalesce(array_agg(fm.user_id), '{}') into v_people
    from public.family_members as fm
    where fm.family_id = v_series.family_id
      and fm.user_id = any (v_series.participant_ids)
      and fm.kind <> 'adult';

    if v_series.charge = 'custody' then
      v_carers := array_remove(array[private.custodian(v_series.family_id, v_starts)], null);
    else
      select coalesce(array_agg(fm.user_id), '{}') into v_carers
      from public.family_members as fm
      where fm.family_id = v_series.family_id
        and fm.user_id = any (v_series.responsible_ids)
        and fm.kind = 'adult';
    end if;

    perform private.set_event_participants(v_event, v_series.family_id, v_people, v_carers);

    -- Told once about the series, an adult in charge is taken to be going each time.
    update public.event_participants
    set attendance_status = 'going', responded_at = now()
    where event_id = v_event and is_responsible;

    v_made := v_made + 1;
  end loop;

  update public.event_series
  set generated_until = greatest(coalesce(generated_until, p_until), p_until)
  where id = v_series.id;

  perform set_config('ounira.quiet', 'off', true);
  perform set_config('ounira.series_writing', 'off', true);
  return v_made;
end;
$$;

revoke all on function private.lay_out_series(uuid, date) from public;

-- How far ahead a series is laid out.
create function private.series_horizon()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'UTC')::date + 56;
$$;

-- Removes the occurrences still to come that nobody changed on their own, so that the
-- series can be drawn again, or because it is going.
create function private.clear_series(p_series_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.hush_series(p_series_id);
  perform set_config('ounira.quiet', 'on', true);
  perform set_config('ounira.series_writing', 'on', true);

  delete from public.events as e
  where e.series_id = p_series_id and e.starts_at > now() and not e.series_detached;

  update public.event_series set generated_until = null where id = p_series_id;

  perform set_config('ounira.quiet', 'off', true);
  perform set_config('ounira.series_writing', 'off', true);
end;
$$;

revoke all on function private.clear_series(uuid) from public;

-- Every day: each series that is still running is laid out as far as the horizon.
create function private.extend_all_series()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_series uuid;
  v_made integer := 0;
begin
  for v_series in
    select s.id
    from public.event_series as s
    where (s.ends_on is null or s.ends_on >= (now() at time zone s.timezone)::date)
      and coalesce(s.generated_until, s.starts_on - 1) < private.series_horizon()
  loop
    v_made := v_made + private.lay_out_series(v_series, private.series_horizon());
  end loop;
  return v_made;
end;
$$;

revoke all on function private.extend_all_series() from public;

select cron.schedule('ounira-event-series', '10 3 * * *', 'select private.extend_all_series()');

-- ---------------------------------------------------------------------------
-- Custody changes: the occurrences still to come follow it
-- ---------------------------------------------------------------------------
-- Who a pattern names for a moment, whoever they are now.
create function private.custody_named(p_schedule public.custody_schedules, p_at timestamptz)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select p_schedule.days[
    (((((p_at at time zone p_schedule.timezone)::date - p_schedule.starts_on)
      % (p_schedule.weeks * 7)) + p_schedule.weeks * 7) % (p_schedule.weeks * 7)) + 1
  ];
$$;

revoke all on function private.custody_named(public.custody_schedules, timestamptz) from public;

-- Only the days whose adult changed are touched: on the others, whoever took an
-- occurrence from the adult who could not go keeps it.
create function private.follow_custody()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event record;
  v_who uuid;
  v_people uuid[];
begin
  perform set_config('ounira.quiet', 'on', true);

  for v_event in
    select e.id, e.starts_at, e.series_id
    from public.events as e
    join public.event_series as s on s.id = e.series_id
    where s.family_id = new.family_id
      and s.charge = 'custody'
      and e.starts_at > now()
      and not e.series_detached
  loop
    continue when tg_op = 'UPDATE'
      and private.custody_named(old, v_event.starts_at)
        is not distinct from private.custody_named(new, v_event.starts_at);

    v_who := private.custodian(new.family_id, v_event.starts_at);
    perform private.hush_series(v_event.series_id);

    select coalesce(array_agg(ep.user_id), '{}') into v_people
    from public.event_participants as ep
    join public.family_members as fm
      on fm.family_id = new.family_id and fm.user_id = ep.user_id
    where ep.event_id = v_event.id and fm.kind <> 'adult';

    perform private.set_event_participants(
      v_event.id, new.family_id, v_people, array_remove(array[v_who], null)
    );
    update public.event_participants
    set attendance_status = 'going', responded_at = now()
    where event_id = v_event.id and is_responsible;
  end loop;

  perform set_config('ounira.quiet', 'off', true);
  return null;
end;
$$;

revoke all on function private.follow_custody() from public;

create trigger custody_schedules_follow
after insert or update on public.custody_schedules
for each row execute function private.follow_custody();

-- ---------------------------------------------------------------------------
-- Functions callable by signed-in users
-- ---------------------------------------------------------------------------

-- Whether the caller may write this family's repeating events, and as what. An adult
-- whose role writes may write any; an elder writes their own; a child none.
create function private.series_writer_kind(p_family_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select fm.kind
  from public.family_members as fm
  where fm.family_id = p_family_id
    and fm.user_id = (select auth.uid())
    and fm.role in ('owner', 'admin', 'member')
    and fm.kind in ('adult', 'elder');
$$;

revoke all on function private.series_writer_kind(uuid) from public;

-- Tells the people of a series, except whoever did it, something about the whole of it.
create function private.notify_series(p_series public.event_series, p_type text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_next record;
  v_person uuid;
begin
  select e.id, e.starts_at, e.all_day into v_next
  from public.events as e
  where e.series_id = p_series.id and e.starts_at > now()
  order by e.starts_at
  limit 1;

  for v_person in
    select fm.user_id
    from public.family_members as fm
    where fm.family_id = p_series.family_id
      and fm.user_id is distinct from v_actor
      and (
        fm.user_id = any (p_series.participant_ids)
        or (p_series.charge = 'chosen' and fm.user_id = any (p_series.responsible_ids))
        or (p_series.charge = 'custody' and fm.kind = 'adult'
            and fm.role in ('owner', 'admin', 'member'))
      )
  loop
    perform private.notify(
      v_person,
      p_series.family_id,
      p_type,
      jsonb_build_object(
        'series_id', p_series.id,
        'title', p_series.title,
        'actor_name', private.display_name_of(v_actor)
      ) || case
        when v_next.id is null or p_type = 'series_cancelled' then '{}'::jsonb
        else jsonb_build_object(
          'event_id', v_next.id, 'starts_at', v_next.starts_at, 'all_day', v_next.all_day
        )
      end
    );
  end loop;
end;
$$;

revoke all on function private.notify_series(public.event_series, text) from public;

create function public.save_event_series(
  p_id uuid,
  p_family_id uuid,
  p_title text,
  p_description text,
  p_location_label text,
  p_all_day boolean,
  p_start_time time,
  p_duration_minutes integer,
  p_timezone text,
  p_every_weeks integer,
  p_weekdays smallint[],
  p_starts_on date,
  p_ends_on date,
  p_participant_ids uuid[],
  p_responsible_ids uuid[],
  p_charge text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_kind text := private.series_writer_kind(p_family_id);
  v_weekdays smallint[];
  v_people uuid[] := coalesce(p_participant_ids, '{}');
  v_carers uuid[] := coalesce(p_responsible_ids, '{}');
  v_charge text := coalesce(p_charge, 'chosen');
  v_series public.event_series;
begin
  if v_kind is null then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  if p_id is not null then
    select * into v_series from public.event_series as s where s.id = p_id for update;
    if v_series.id is null or v_series.family_id <> p_family_id then
      raise exception 'not_found' using errcode = 'P0002';
    end if;
    -- An elder changes only what they wrote.
    if v_kind = 'elder' and v_series.created_by is distinct from v_user then
      raise exception 'not_authorized' using errcode = '42501';
    end if;
  elsif (
    select count(*) from public.event_series as s where s.family_id = p_family_id
  ) >= 200 then
    raise exception 'series_limit_reached';
  end if;

  select array_agg(distinct d order by d) into v_weekdays
  from unnest(p_weekdays) as d
  where d between 0 and 6;

  if v_charge = 'custody' then
    v_carers := '{}';
  end if;

  if v_weekdays is null
    or p_starts_on is null
    or p_ends_on < p_starts_on
    or coalesce(p_every_weeks, 1) not in (1, 2)
    or v_charge not in ('chosen', 'custody')
    or (not coalesce(p_all_day, false)
        and (p_start_time is null or coalesce(p_duration_minutes, 0) not between 1 and 1440))
    -- Whose it is: children and elders of the family. In charge: its adults.
    or exists (
      select 1 from unnest(v_people) as person
      where not exists (
        select 1 from public.family_members as fm
        where fm.family_id = p_family_id and fm.user_id = person and fm.kind <> 'adult'
      )
    )
    or exists (
      select 1 from unnest(v_carers) as person
      where not exists (
        select 1 from public.family_members as fm
        where fm.family_id = p_family_id and fm.user_id = person and fm.kind = 'adult'
      )
    )
    or (v_charge = 'custody' and not exists (
      select 1 from public.families as f
      where f.id = p_family_id and 'shared_custody' = any (f.cares_for)
    ))
  then
    raise exception 'invalid_series';
  end if;

  if p_id is null then
    insert into public.event_series (
      family_id, created_by, title, description, location_label, all_day, start_time,
      duration_minutes, timezone, every_weeks, weekdays, starts_on, ends_on,
      participant_ids, responsible_ids, charge
    )
    values (
      p_family_id, v_user, btrim(p_title), nullif(btrim(p_description), ''),
      nullif(btrim(p_location_label), ''), coalesce(p_all_day, false),
      coalesce(p_start_time, '00:00'), coalesce(p_duration_minutes, 60),
      private.known_timezone(p_timezone), coalesce(p_every_weeks, 1), v_weekdays,
      p_starts_on, p_ends_on, v_people, v_carers, v_charge
    )
    returning * into v_series;
  else
    perform private.clear_series(p_id);
    update public.event_series
    set
      title = btrim(p_title),
      description = nullif(btrim(p_description), ''),
      location_label = nullif(btrim(p_location_label), ''),
      all_day = coalesce(p_all_day, false),
      start_time = coalesce(p_start_time, '00:00'),
      duration_minutes = coalesce(p_duration_minutes, 60),
      timezone = private.known_timezone(p_timezone),
      every_weeks = coalesce(p_every_weeks, 1),
      weekdays = v_weekdays,
      starts_on = p_starts_on,
      ends_on = p_ends_on,
      participant_ids = v_people,
      responsible_ids = v_carers,
      charge = v_charge
    where id = p_id
    returning * into v_series;
  end if;

  perform private.lay_out_series(v_series.id, private.series_horizon());
  perform private.notify_series(
    v_series, case when p_id is null then 'series_added' else 'series_changed' end
  );
  return v_series.id;
end;
$$;

-- Removes a repeating event: the occurrences still to come go with it, those already
-- past stay as they were, and so does one that was changed on its own.
create function public.delete_event_series(p_series_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_series public.event_series;
  v_kind text;
begin
  select * into v_series from public.event_series as s where s.id = p_series_id for update;
  if v_series.id is not null then
    v_kind := private.series_writer_kind(v_series.family_id);
  end if;

  if v_kind is null or (v_kind = 'elder' and v_series.created_by is distinct from v_user) then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  perform private.clear_series(p_series_id);
  perform private.notify_series(v_series, 'series_cancelled');
  delete from public.event_series where id = p_series_id;
end;
$$;

revoke all on function public.save_event_series(
  uuid, uuid, text, text, text, boolean, time, integer, text, integer, smallint[], date, date,
  uuid[], uuid[], text
) from public, anon;
revoke all on function public.delete_event_series(uuid) from public, anon;

grant execute on function public.save_event_series(
  uuid, uuid, text, text, text, boolean, time, integer, text, integer, smallint[], date, date,
  uuid[], uuid[], text
) to authenticated;
grant execute on function public.delete_event_series(uuid) to authenticated;
