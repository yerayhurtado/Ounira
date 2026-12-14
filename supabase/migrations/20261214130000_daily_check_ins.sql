-- How the elders of a family are today. Decided 2026-12-14.
--
-- An elder can tell the adults of the family how they are, once a day, with one tap:
-- good, so-so or bad. It is the same kind of thing as their location: about a person
-- the family looks after, for the adults of that family and nobody else.
--
-- The rules (docs/SECURITY.md, section 8):
--   * It is turned on by the elder, on their own phone, and they can turn it off.
--     Nobody answers for someone else, whatever their role.
--   * Only the adults of that family can see the answer, and the person themselves.
--     Never another elder or a child, never another family.
--   * Only today's answer is kept: one row per person and family, each answer
--     overwrites the last, and it is erased when the person's day ends. There is no
--     history to read. This is how someone says they feel, not a medical record.
--   * The adults are told when the answer is "bad", and only then. Not answering
--     tells nobody anything.
--   * The person is reminded once, in the morning, on a day they have not answered.
create table public.daily_check_ins (
  family_id uuid not null references public.families (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  started_at timestamptz not null default now(),
  -- The clock the person lives by, as their phone last said it: it decides when their
  -- day begins and ends.
  timezone text not null default 'UTC',
  -- Today's answer. Absent until the person gives one, and again once their day is over.
  mood text,
  -- The person's own calendar day the answer is for.
  day date,
  answered_at timestamptz,
  -- The last day the person was reminded, so that it happens once a day.
  reminded_on date,
  primary key (family_id, user_id),
  constraint daily_check_ins_mood_valid check (mood is null or mood in ('good', 'okay', 'bad')),
  constraint daily_check_ins_answer_complete check (
    (mood is null and day is null and answered_at is null)
    or (mood is not null and day is not null and answered_at is not null)
  )
);

comment on table public.daily_check_ins is
  'How an elder says they are today, for the adults of the family. Latest answer only.';

create index daily_check_ins_user_id_idx on public.daily_check_ins (user_id);

-- A name of a timezone the database knows, or UTC for anything else.
create function private.known_timezone(p_timezone text)
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select tz.name from pg_catalog.pg_timezone_names as tz where tz.name = btrim(p_timezone)),
    'UTC'
  );
$$;

revoke all on function private.known_timezone(text) from public;

-- Someone who leaves the family, or is no longer one of its elders, stops telling it
-- how they are, and what they last said goes with it.
create function private.end_departed_check_in()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.daily_check_ins as c
  where c.family_id = old.family_id and c.user_id = old.user_id;
  return null;
end;
$$;

revoke all on function private.end_departed_check_in() from public;

create trigger family_members_end_check_in
after delete on public.family_members
for each row execute function private.end_departed_check_in();

create trigger family_members_end_check_in_on_kind
after update of kind on public.family_members
for each row
when (old.kind = 'elder' and new.kind is distinct from 'elder')
execute function private.end_departed_check_in();

-- ---------------------------------------------------------------------------
-- Row Level Security and grants
-- ---------------------------------------------------------------------------
alter table public.daily_check_ins enable row level security;

revoke all on table public.daily_check_ins from anon, authenticated;
grant select on table public.daily_check_ins to authenticated;

create policy "The person and the adults of the family can read how they are"
on public.daily_check_ins for select
to authenticated
using (user_id = (select auth.uid()) or (select private.is_family_adult(family_id)));

-- ---------------------------------------------------------------------------
-- Functions
-- ---------------------------------------------------------------------------

-- Turns it on for one of the caller's families. Only for an elder of that family.
create function public.start_daily_check_in(p_family_id uuid, p_timezone text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if not exists (
    select 1 from public.family_members as fm
    where fm.family_id = p_family_id and fm.user_id = v_user and fm.kind = 'elder'
  ) then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  insert into public.daily_check_ins (family_id, user_id, timezone)
  values (p_family_id, v_user, private.known_timezone(p_timezone))
  on conflict (family_id, user_id) do update set timezone = excluded.timezone;
end;
$$;

-- Turns it off for a family. What the person last said goes with it.
create function public.stop_daily_check_in(p_family_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  delete from public.daily_check_ins as c
  where c.family_id = p_family_id and c.user_id = v_user;
end;
$$;

-- Records how the caller is today, in every family they have turned this on for,
-- replacing what they said before. The day is theirs: the date on the clock they live
-- by. Returns how many families took it: zero tells the phone it is turned off.
create function public.answer_daily_check_in(p_mood text, p_timezone text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_timezone text := private.known_timezone(p_timezone);
  v_count integer;
begin
  if v_user is null then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if p_mood is null or p_mood not in ('good', 'okay', 'bad') then
    raise exception 'invalid_mood';
  end if;

  update public.daily_check_ins
  set
    mood = p_mood,
    day = (now() at time zone v_timezone)::date,
    answered_at = now(),
    timezone = v_timezone
  where user_id = v_user;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.start_daily_check_in(uuid, text) from public, anon;
revoke all on function public.stop_daily_check_in(uuid) from public, anon;
revoke all on function public.answer_daily_check_in(text, text) from public, anon;

grant execute on function public.start_daily_check_in(uuid, text) to authenticated;
grant execute on function public.stop_daily_check_in(uuid) to authenticated;
grant execute on function public.answer_daily_check_in(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- News: a kind of its own, which a person can turn off like the others.
-- ---------------------------------------------------------------------------
alter table public.notification_preferences
  add column wellbeing boolean not null default true;

alter table public.notifications drop constraint notifications_type_valid;
alter table public.notifications add constraint notifications_type_valid check (
  type in (
    'event_added', 'event_assigned', 'event_needs_carer',
    'event_changed', 'event_cancelled', 'event_reminder',
    'event_response', 'event_charge_taken',
    'location_started', 'location_paused', 'location_resumed',
    'check_in_bad', 'check_in_reminder',
    'member_joined', 'role_changed', 'kind_changed'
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
      'event_changed', 'event_cancelled', 'event_reminder'
    ) then 'events'
    when p_type in ('event_response', 'event_charge_taken') then 'responses'
    when p_type in ('location_started', 'location_paused', 'location_resumed') then 'location'
    when p_type in ('check_in_bad', 'check_in_reminder') then 'wellbeing'
    else 'family'
  end;
$$;

create or replace function private.push_topic(p_type text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_type
    when 'event_reminder' then 'reminders'
    when 'event_assigned' then 'assigned'
    when 'event_needs_carer' then 'needs_carer'
    when 'check_in_bad' then 'unwell'
    when 'check_in_reminder' then 'check_in'
    else private.notification_category(p_type)
  end;
$$;

-- It names the kind of news and nothing else: not who, and not what they said.
create or replace function private.push_text(p_category text, p_locale text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_category
    when 'reminders' then case p_locale
      when 'es' then 'Tienes un evento pronto.'
      when 'ca' then 'Tens un esdeveniment aviat.'
      else 'You have an event coming up.'
    end
    when 'assigned' then case p_locale
      when 'es' then 'Te han puesto a cargo de un evento. Confirma si puedes ir.'
      when 'ca' then 'T''han posat a càrrec d''un esdeveniment. Confirma si hi pots anar.'
      else 'You were put in charge of an event. Confirm whether you can go.'
    end
    when 'needs_carer' then case p_locale
      when 'es' then 'Un evento de tu familia no tiene quien se encargue. ¿Puedes tú?'
      when 'ca' then 'Un esdeveniment de la teva família no té qui se n''encarregui. Pots tu?'
      else 'An event in your family has nobody in charge. Can you take it?'
    end
    when 'unwell' then case p_locale
      when 'es' then 'Alguien de quien cuidas no se encuentra bien.'
      when 'ca' then 'Algú de qui tens cura no es troba bé.'
      else 'Someone you look after is not feeling well.'
    end
    when 'check_in' then case p_locale
      when 'es' then '¿Cómo estás hoy? Cuéntaselo a tu familia.'
      when 'ca' then 'Com estàs avui? Explica-ho a la teva família.'
      else 'How are you today? Let your family know.'
    end
    when 'events' then case p_locale
      when 'es' then 'Hay novedades en un evento en el que participas.'
      when 'ca' then 'Hi ha novetats en un esdeveniment en què participes.'
      else 'There is news about an event you are part of.'
    end
    when 'responses' then case p_locale
      when 'es' then 'Alguien ha respondido a uno de tus eventos.'
      when 'ca' then 'Algú ha respost a un dels teus esdeveniments.'
      else 'Someone answered one of your events.'
    end
    when 'location' then case p_locale
      when 'es' then 'Hay novedades en la ubicación de alguien de quien cuidas.'
      when 'ca' then 'Hi ha novetats en la ubicació d''algú de qui tens cura.'
      else 'There is news about the location of someone you look after.'
    end
    else case p_locale
      when 'es' then 'Hay novedades en tu familia.'
      when 'ca' then 'Hi ha novetats a la teva família.'
      else 'There is news in your family.'
    end
  end;
$$;

-- The same as before, with the new kind of news and who it can reach.
create or replace function private.notify(p_user_id uuid, p_family_id uuid, p_type text, p_data jsonb)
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

  -- News follows what a person is in the family. A child or an elder hears about the
  -- events they are in, and about a change to their own role or kind, which is about
  -- them; an elder, who can write events, also about the answers to them. Where people
  -- are is the adults' concern, and how the elders are is between them and the adults.
  select fm.kind into v_kind
  from public.family_members as fm
  where fm.family_id = p_family_id and fm.user_id = p_user_id;

  if (v_kind = 'child' and v_category in ('responses', 'location', 'wellbeing'))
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

  if not coalesce(v_preferences.push, true) then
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

-- The adults of the family hear when an elder says they are not well. Saying it again
-- the same day is not news; saying it on another day is.
create function private.notify_check_in()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_adult uuid;
begin
  if new.mood is distinct from 'bad'
    or (old.mood = 'bad' and old.day is not distinct from new.day) then
    return new;
  end if;

  for v_adult in
    select fm.user_id
    from public.family_members as fm
    where fm.family_id = new.family_id
      and fm.kind = 'adult'
      and fm.user_id <> new.user_id
  loop
    perform private.notify(
      v_adult,
      new.family_id,
      'check_in_bad',
      jsonb_build_object('user_id', new.user_id, 'name', private.display_name_of(new.user_id))
    );
  end loop;
  return new;
end;
$$;

create trigger daily_check_ins_notify
after update of mood on public.daily_check_ins
for each row execute function private.notify_check_in();

revoke all on function private.notify_check_in() from public;

-- ---------------------------------------------------------------------------
-- Every ten minutes: yesterday's answers are erased, and whoever has not said how
-- they are this morning is reminded, once.
-- ---------------------------------------------------------------------------
create function private.tend_daily_check_ins()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_due record;
  v_sent integer := 0;
begin
  update public.daily_check_ins as c
  set mood = null, day = null, answered_at = null
  where c.day < (now() at time zone c.timezone)::date;

  -- Between ten and noon by the person's own clock. Not on the morning they turned
  -- it on: they have just seen the question.
  for v_due in
    select distinct on (c.user_id)
      c.user_id, c.family_id, (now() at time zone c.timezone)::date as today
    from public.daily_check_ins as c
    where c.mood is null
      and (now() at time zone c.timezone)::time >= time '10:00'
      and (now() at time zone c.timezone)::time < time '12:00'
      and c.reminded_on is distinct from (now() at time zone c.timezone)::date
      and c.started_at <= now() - interval '3 hours'
      -- Someone who answered in one family today has answered.
      and not exists (
        select 1 from public.daily_check_ins as other
        where other.user_id = c.user_id and other.mood is not null
      )
    order by c.user_id, c.started_at
  loop
    update public.daily_check_ins as c
    set reminded_on = v_due.today
    where c.user_id = v_due.user_id;

    perform private.notify(v_due.user_id, v_due.family_id, 'check_in_reminder', '{}'::jsonb);
    v_sent := v_sent + 1;
  end loop;

  return v_sent;
end;
$$;

revoke all on function private.tend_daily_check_ins() from public;

select cron.schedule(
  'ounira-daily-check-ins',
  '*/10 * * * *',
  $cron$select private.tend_daily_check_ins()$cron$
);
