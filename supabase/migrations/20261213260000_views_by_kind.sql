-- What each person sees and does, by what they are in the family. Decided 2026-12-14.
--
-- An event belongs to the people chosen for it. An adult sees the whole calendar of
-- the family. A child or an elder sees only the events they are in (and an elder,
-- those they wrote): a family's calendar also holds what its adults would not put in
-- front of a child, and what is one person's is no business of the other.
--
-- A child or an elder does not answer whether they are coming: the event is made for
-- them, it shows on their phone, and they are reminded of it. A child changes no
-- event. An elder may write events, and change or delete only those. A child does not
-- leave the family on their own, because that would end the sharing of their
-- location; an adult takes them out, or changes their kind.
--
-- These are rules of the database, not of the screens. They are written as guards on
-- the tables, so that they hold whatever function, present or future, does the writing.

-- What the caller is in a family: 'adult', 'child', 'elder', or null for a stranger.
create function private.own_kind(p_family_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select fm.kind
  from public.family_members as fm
  where fm.family_id = p_family_id and fm.user_id = (select auth.uid());
$$;

-- Whether the caller may read an event. SECURITY DEFINER so that it can look at who
-- takes part without going through the rule on participants, which itself asks about
-- events.
create function private.can_see_event(p_event_id uuid, p_family_id uuid, p_created_by uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.family_members as fm
    where fm.family_id = p_family_id
      and fm.user_id = (select auth.uid())
      and (
        fm.kind = 'adult'
        or p_created_by = fm.user_id
        or exists (
          select 1
          from public.event_participants as ep
          where ep.event_id = p_event_id and ep.user_id = fm.user_id
        )
      )
  );
$$;

revoke all on function private.own_kind(uuid) from public;
revoke all on function private.can_see_event(uuid, uuid, uuid) from public;
grant execute on function private.can_see_event(uuid, uuid, uuid) to authenticated;

drop policy "Members can read the events of their families" on public.events;

create policy "Adults read all family events, the others those they are in"
on public.events for select
to authenticated
using ((select private.can_see_event(id, family_id, created_by)));

-- Who takes part follows from the events one can read: the rule on participants
-- already asks for the event, and now gets only the ones above.

-- ---------------------------------------------------------------------------
-- Who changes an event.
-- ---------------------------------------------------------------------------
create function private.guard_event_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text := private.own_kind(coalesce(new.family_id, old.family_id));
begin
  if v_kind = 'child' then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if v_kind = 'elder'
    and tg_op <> 'INSERT'
    and old.created_by is distinct from (select auth.uid()) then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger events_guard_change
before insert or update or delete on public.events
for each row execute function private.guard_event_change();

-- ---------------------------------------------------------------------------
-- Being in an event. A child or an elder is simply in it: nobody waits for their
-- answer, and they do not give one. They do not put themselves in charge of an
-- event either, except an elder in the events they wrote.
-- ---------------------------------------------------------------------------
create function private.guard_participation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_family uuid;
  v_author uuid;
  v_kind text;
begin
  select e.family_id, e.created_by into v_family, v_author
  from public.events as e
  where e.id = new.event_id;

  select fm.kind into v_kind
  from public.family_members as fm
  where fm.family_id = v_family and fm.user_id = new.user_id;

  if v_kind is null or v_kind = 'adult' then
    return new;
  end if;

  -- Their own "no" or "maybe" is refused; anything else leaves them as coming,
  -- including an event whose time changes, which asks the adults in it again.
  if new.user_id = v_actor and new.attendance_status in ('not_going', 'maybe') then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  new.attendance_status := 'going';

  if new.user_id is distinct from v_actor then
    return new;
  end if;

  if (tg_op = 'INSERT' or new.is_responsible is distinct from old.is_responsible)
    and (v_kind = 'child' or v_author is distinct from v_actor) then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger event_participants_guard
before insert or update on public.event_participants
for each row execute function private.guard_participation();

-- Nobody is left waiting for an answer that will not come: neither in the events
-- written before this rule, nor when an adult becomes a child or an elder.
update public.event_participants as ep
set attendance_status = 'going'
from public.events as e, public.family_members as fm
where e.id = ep.event_id
  and fm.family_id = e.family_id
  and fm.user_id = ep.user_id
  and fm.kind in ('child', 'elder')
  and ep.attendance_status = 'pending';

create function private.settle_attendance_on_kind_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.event_participants as ep
  set attendance_status = 'going'
  from public.events as e
  where e.id = ep.event_id
    and e.family_id = new.family_id
    and ep.user_id = new.user_id
    and ep.attendance_status = 'pending';
  return new;
end;
$$;

create trigger family_members_settle_attendance
after update of kind on public.family_members
for each row
when (new.kind in ('child', 'elder') and old.kind is distinct from new.kind)
execute function private.settle_attendance_on_kind_change();

-- ---------------------------------------------------------------------------
-- A child does not leave the family on their own.
-- ---------------------------------------------------------------------------
create function private.forbid_child_leaving()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.kind = 'child' and old.user_id = (select auth.uid()) then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  return old;
end;
$$;

create trigger family_members_forbid_child_leaving
before delete on public.family_members
for each row execute function private.forbid_child_leaving();

revoke all on function private.guard_event_change() from public;
revoke all on function private.guard_participation() from public;
revoke all on function private.settle_attendance_on_kind_change() from public;
revoke all on function private.forbid_child_leaving() from public;

-- ---------------------------------------------------------------------------
-- News by kind, and reminders.
-- ---------------------------------------------------------------------------
alter table public.notifications drop constraint notifications_type_valid;
alter table public.notifications add constraint notifications_type_valid check (
  type in (
    'event_added', 'event_changed', 'event_cancelled', 'event_reminder',
    'event_response', 'event_charge_taken',
    'location_started', 'location_paused', 'location_resumed',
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
    when p_type in ('event_added', 'event_changed', 'event_cancelled', 'event_reminder')
      then 'events'
    when p_type in ('event_response', 'event_charge_taken') then 'responses'
    when p_type in ('location_started', 'location_paused', 'location_resumed') then 'location'
    else 'family'
  end;
$$;

-- What the phone shows. It names the kind of news and nothing else.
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
  -- are is the adults' concern.
  select fm.kind into v_kind
  from public.family_members as fm
  where fm.family_id = p_family_id and fm.user_id = p_user_id;

  if (v_kind = 'child' and v_category in ('responses', 'location'))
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
        'body', private.push_text(
          case when p_type = 'event_reminder' then 'reminders' else v_category end, v_locale
        ),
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

-- Which reminders have gone out, so that none goes twice. Not reachable from the API.
create table private.event_reminders (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  lead text not null check (lead in ('day', 'soon')),
  sent_at timestamptz not null default now(),
  primary key (event_id, user_id, lead)
);

alter table private.event_reminders enable row level security;
revoke all on table private.event_reminders from public, anon, authenticated;

-- Reminds everyone in an event that it is coming: the day before, and within the
-- hour before it starts. An event that lasts all day is announced the evening before,
-- by the clock of the place it was written in. An event written at the last minute is
-- not announced again: the person has just been told of it.
create function private.send_event_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_due record;
  v_event public.events;
  v_sent integer := 0;
begin
  for v_due in
    with upcoming as (
      select
        e.id,
        e.all_day,
        e.created_at,
        case
          when e.all_day then
            (e.starts_at at time zone 'UTC')::date::timestamp at time zone coalesce(
              (select tz.name from pg_catalog.pg_timezone_names as tz where tz.name = e.timezone),
              'UTC'
            )
          else e.starts_at
        end as begins
      from public.events as e
      where e.starts_at > now() - interval '1 day' and e.starts_at < now() + interval '2 days'
    ),
    due as (
      select u.id, 'day' as lead
      from upcoming as u
      where (
          not u.all_day
          and u.begins > now() + interval '12 hours'
          and u.begins <= now() + interval '24 hours'
          and u.created_at <= now() - interval '6 hours'
        )
        or (
          u.all_day
          and u.begins > now()
          and u.begins <= now() + interval '5 hours'
          and u.created_at <= now() - interval '1 hour'
        )
      union all
      select u.id, 'soon'
      from upcoming as u
      where not u.all_day
        and u.begins > now()
        and u.begins <= now() + interval '1 hour'
        and u.created_at <= u.begins - interval '3 hours'
    )
    select d.id as event_id, d.lead, ep.user_id
    from due as d
    join public.event_participants as ep on ep.event_id = d.id
    where ep.attendance_status <> 'not_going'
      and not exists (
        select 1
        from private.event_reminders as r
        where r.event_id = d.id and r.user_id = ep.user_id and r.lead = d.lead
      )
  loop
    insert into private.event_reminders (event_id, user_id, lead)
    values (v_due.event_id, v_due.user_id, v_due.lead)
    on conflict do nothing;

    if found then
      select * into v_event from public.events as e where e.id = v_due.event_id;
      perform private.notify(
        v_due.user_id,
        v_event.family_id,
        'event_reminder',
        private.event_facts(v_event) || jsonb_build_object('lead', v_due.lead)
      );
      v_sent := v_sent + 1;
    end if;
  end loop;

  return v_sent;
end;
$$;

revoke all on function private.send_event_reminders() from public;

create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'ounira-event-reminders',
  '*/10 * * * *',
  $cron$select private.send_event_reminders()$cron$
);
