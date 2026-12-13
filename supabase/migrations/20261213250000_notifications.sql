-- Notifications: what a person is told about, inside the app and on their phone.
--
-- The rules, decided 2026-12-13:
--   * Few and useful. A person is told about four kinds of thing, and can turn each
--     kind off: events they are part of, answers to events they wrote, the location
--     of the people they look after, and their family.
--   * Nobody is told about what they did themselves.
--   * A notification belongs to one person. Only they can read it, mark it as read
--     or delete it. Nobody, not even an owner, sees someone else's.
--   * Clients never write one. They are written here, by triggers on the tables
--     where the thing happened, so no path that changes an event or a share can
--     forget to tell people.
--   * A row keeps what happened (`type`) and the few facts needed to say it
--     (`data`): the app writes the sentence in the reader's language.
--   * The push sent to a phone says only that there is news of a kind. No title,
--     no name, no place: a lock screen is read by whoever holds the phone.
--   * They are not an archive: a person's notifications older than 90 days are
--     removed when a new one is written for them.

create extension if not exists pg_net with schema extensions;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  family_id uuid references public.families (id) on delete cascade,
  type text not null,
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint notifications_type_valid check (
    type in (
      'event_added', 'event_changed', 'event_cancelled',
      'event_response', 'event_charge_taken',
      'location_started', 'location_paused', 'location_resumed',
      'member_joined', 'role_changed', 'kind_changed'
    )
  ),
  constraint notifications_data_is_object check (jsonb_typeof(data) = 'object')
);

comment on table public.notifications is
  'What one person is told about. Written by triggers only; readable by its recipient only.';

create index notifications_user_id_created_at_idx
on public.notifications (user_id, created_at desc);

create index notifications_family_id_idx on public.notifications (family_id);

-- A missing row means "everything on".
create table public.notification_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  events boolean not null default true,
  responses boolean not null default true,
  location boolean not null default true,
  family boolean not null default true,
  -- Whether news also reaches the phone when the app is closed.
  push boolean not null default true,
  updated_at timestamptz not null default now()
);

create trigger notification_preferences_set_updated_at
before update on public.notification_preferences
for each row execute function private.set_updated_at();

-- Where to reach a person's phones. One row per installation of the app.
create table public.push_tokens (
  token text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  platform text not null,
  updated_at timestamptz not null default now(),
  constraint push_tokens_token_valid check (
    token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{8,80}\]$'
  ),
  constraint push_tokens_platform_valid check (platform in ('ios', 'android'))
);

create index push_tokens_user_id_idx on public.push_tokens (user_id);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.notifications enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.push_tokens enable row level security;

revoke all on public.notifications from anon, authenticated;
revoke all on public.notification_preferences from anon, authenticated;
revoke all on public.push_tokens from anon, authenticated;

-- A person reads their own notifications, marks them as read and deletes them.
-- Nothing else about a notification can be changed, and none can be written.
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

create policy notifications_select_own on public.notifications
for select to authenticated
using (user_id = (select auth.uid()));

create policy notifications_update_own on public.notifications
for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy notifications_delete_own on public.notifications
for delete to authenticated
using (user_id = (select auth.uid()));

grant select on public.notification_preferences to authenticated;
grant insert (user_id, events, responses, location, family, push)
on public.notification_preferences to authenticated;
-- `user_id` is in the list because saving is "insert, or update if it exists", which
-- rewrites every column it was given; the policy below keeps it the person's own.
grant update (user_id, events, responses, location, family, push)
on public.notification_preferences to authenticated;

create policy notification_preferences_select_own on public.notification_preferences
for select to authenticated
using (user_id = (select auth.uid()));

create policy notification_preferences_insert_own on public.notification_preferences
for insert to authenticated
with check (user_id = (select auth.uid()));

create policy notification_preferences_update_own on public.notification_preferences
for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- push_tokens has no policy: clients reach it only through the two functions below.

-- ---------------------------------------------------------------------------
-- Push tokens
-- ---------------------------------------------------------------------------

-- Says "this phone is mine". A phone belongs to whoever is signed in on it now: if
-- someone else was, they stop being reached there.
create function public.register_push_token(p_token text, p_platform text)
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

  insert into public.push_tokens (token, user_id, platform)
  values (p_token, v_user, p_platform)
  on conflict (token) do update
  set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
end;
$$;

-- Called when the person signs out: this phone must stop receiving their news.
create function public.unregister_push_token(p_token text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_tokens
  where token = p_token and user_id = (select auth.uid());
$$;

revoke all on function public.register_push_token(text, text) from public, anon;
revoke all on function public.unregister_push_token(text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;
grant execute on function public.unregister_push_token(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Writing a notification
-- ---------------------------------------------------------------------------

create function private.notification_category(p_type text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_type in ('event_added', 'event_changed', 'event_cancelled') then 'events'
    when p_type in ('event_response', 'event_charge_taken') then 'responses'
    when p_type in ('location_started', 'location_paused', 'location_resumed') then 'location'
    else 'family'
  end;
$$;

-- What the phone shows. It names the kind of news and nothing else.
create function private.push_text(p_category text, p_locale text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_category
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

-- Tells one person one thing, if they want to hear about that kind of thing, and
-- passes it on to their phones. Sending to the phones can fail (no network from the
-- database, a service that is down): that never undoes what the person was doing.
create function private.notify(p_user_id uuid, p_family_id uuid, p_type text, p_data jsonb)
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
begin
  if p_user_id is null then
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
        'body', private.push_text(v_category, v_locale),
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

revoke all on function private.notification_category(text) from public;
revoke all on function private.push_text(text, text) from public;
revoke all on function private.notify(uuid, uuid, text, jsonb) from public;

create function private.display_name_of(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.display_name from public.profiles as p where p.id = p_user_id;
$$;

revoke all on function private.display_name_of(uuid) from public;

-- ---------------------------------------------------------------------------
-- Events
-- ---------------------------------------------------------------------------

create function private.event_facts(p_event public.events)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'event_id', p_event.id,
    'title', p_event.title,
    'starts_at', p_event.starts_at,
    'all_day', p_event.all_day,
    'actor_name', private.display_name_of((select auth.uid()))
  );
$$;

revoke all on function private.event_facts(public.events) from public;

-- Someone is put in an event by somebody else; or someone takes charge of an event,
-- or answers whether they will come, and the person who wrote the event hears of it.
create function private.notify_event_participation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_event public.events;
begin
  select * into v_event from public.events as e where e.id = new.event_id;
  if v_event.id is null then
    return new;
  end if;

  if tg_op = 'INSERT' and new.user_id is distinct from v_actor then
    perform private.notify(
      new.user_id, v_event.family_id, 'event_added', private.event_facts(v_event)
    );
    return new;
  end if;

  -- From here on: what a person did about their own place in the event.
  if new.user_id is distinct from v_actor
    or v_event.created_by is null
    or v_event.created_by = v_actor
  then
    return new;
  end if;

  if new.is_responsible and (tg_op = 'INSERT' or not old.is_responsible) then
    perform private.notify(
      v_event.created_by, v_event.family_id, 'event_charge_taken', private.event_facts(v_event)
    );
  elsif tg_op = 'UPDATE'
    and new.attendance_status is distinct from old.attendance_status
    and new.attendance_status <> 'pending'
  then
    perform private.notify(
      v_event.created_by,
      v_event.family_id,
      'event_response',
      private.event_facts(v_event) || jsonb_build_object('status', new.attendance_status)
    );
  end if;
  return new;
end;
$$;

create trigger event_participants_notify
after insert or update on public.event_participants
for each row execute function private.notify_event_participation();

-- An event moves in time or place. It waits for the end of the change, when who is
-- in the event is settled: someone just added has been told that already, and
-- someone just taken out is told nothing.
create function private.notify_event_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_event public.events;
  v_person uuid;
begin
  select * into v_event from public.events as e where e.id = new.id;
  if v_event.id is null then
    return null;
  end if;

  for v_person in
    select ep.user_id
    from public.event_participants as ep
    where ep.event_id = v_event.id
      and ep.user_id is distinct from v_actor
      and not exists (
        select 1 from public.notifications as n
        where n.user_id = ep.user_id
          and n.type in ('event_added', 'event_changed')
          and n.data ->> 'event_id' = v_event.id::text
          and n.created_at = now()
      )
  loop
    perform private.notify(
      v_person, v_event.family_id, 'event_changed', private.event_facts(v_event)
    );
  end loop;
  return null;
end;
$$;

create constraint trigger events_notify_changed
after update on public.events
deferrable initially deferred
for each row
when (
  old.starts_at is distinct from new.starts_at
  or old.ends_at is distinct from new.ends_at
  or old.all_day is distinct from new.all_day
  or old.location_label is distinct from new.location_label
)
execute function private.notify_event_changed();

-- An event that had not happened yet is deleted. Not when the whole family goes:
-- then there is nobody left to tell.
create function private.notify_event_cancelled()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_person uuid;
begin
  if old.ends_at <= now()
    or not exists (select 1 from public.families as f where f.id = old.family_id)
  then
    return old;
  end if;

  for v_person in
    select ep.user_id
    from public.event_participants as ep
    where ep.event_id = old.id and ep.user_id is distinct from v_actor
  loop
    perform private.notify(
      v_person, old.family_id, 'event_cancelled', private.event_facts(old)
    );
  end loop;
  return old;
end;
$$;

create trigger events_notify_cancelled
before delete on public.events
for each row execute function private.notify_event_cancelled();

-- ---------------------------------------------------------------------------
-- Location: the adults of the family hear when someone they look after starts
-- sharing, pauses it or takes it up again. Never where the person is.
-- ---------------------------------------------------------------------------

create function private.notify_location_share()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type text;
  v_adult uuid;
begin
  if tg_op = 'INSERT' then
    v_type := 'location_started';
  elsif old.paused_at is null and new.paused_at is not null then
    v_type := 'location_paused';
  elsif old.paused_at is not null and new.paused_at is null then
    v_type := 'location_resumed';
  else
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
      v_type,
      jsonb_build_object('user_id', new.user_id, 'name', private.display_name_of(new.user_id))
    );
  end loop;
  return new;
end;
$$;

create trigger location_shares_notify
after insert or update of paused_at on public.location_shares
for each row execute function private.notify_location_share();

-- ---------------------------------------------------------------------------
-- Family: the people who run it hear when someone joins; a person hears when
-- somebody else changes their role or their kind.
-- ---------------------------------------------------------------------------

create function private.notify_family_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_manager uuid;
begin
  if tg_op = 'INSERT' then
    -- The owner's own row is the family being created.
    if new.role = 'owner' then
      return new;
    end if;
    for v_manager in
      select fm.user_id
      from public.family_members as fm
      where fm.family_id = new.family_id
        and fm.role in ('owner', 'admin')
        and fm.user_id <> new.user_id
        and fm.user_id is distinct from v_actor
    loop
      perform private.notify(
        v_manager,
        new.family_id,
        'member_joined',
        jsonb_build_object('user_id', new.user_id, 'name', private.display_name_of(new.user_id))
      );
    end loop;
    return new;
  end if;

  if new.user_id is distinct from v_actor then
    if new.role is distinct from old.role then
      perform private.notify(
        new.user_id,
        new.family_id,
        'role_changed',
        jsonb_build_object('role', new.role, 'actor_name', private.display_name_of(v_actor))
      );
    end if;
    if new.kind is distinct from old.kind then
      perform private.notify(
        new.user_id,
        new.family_id,
        'kind_changed',
        jsonb_build_object('kind', new.kind, 'actor_name', private.display_name_of(v_actor))
      );
    end if;
  end if;
  return new;
end;
$$;

create trigger family_members_notify
after insert or update of role, kind on public.family_members
for each row execute function private.notify_family_member();

revoke all on function private.notify_event_participation() from public;
revoke all on function private.notify_event_changed() from public;
revoke all on function private.notify_event_cancelled() from public;
revoke all on function private.notify_location_share() from public;
revoke all on function private.notify_family_member() from public;
