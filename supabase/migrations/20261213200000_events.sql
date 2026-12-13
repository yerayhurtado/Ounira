-- Phase 2, block 1: events, participants and attendance.
--
-- Reads go through Row Level Security: every member of a family sees all of that
-- family's events. Writes go through the functions in this file, so each rule lives
-- in exactly one place. Clients have no INSERT, UPDATE or DELETE on either table.
--
-- Who may do what (see docs/SECURITY.md):
--   owner, admin, member   create, edit and delete any event of the family
--   viewer                 read only
--   any participant        answers their own attendance, whatever their role

create table public.events (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  -- An event outlives the account that wrote it: it belongs to the family.
  created_by uuid references public.profiles (id) on delete set null,
  title text not null,
  description text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  -- An all-day event is a calendar date, not an instant: it must read as the same
  -- day wherever it is opened. It is stored from 00:00 UTC of its first day to
  -- 00:00 UTC of the day after its last, and the app reads those as plain dates.
  all_day boolean not null default false,
  -- IANA zone of the device that set the times. Display uses the reader's own zone;
  -- this records what the author meant, for recurrence later.
  timezone text,
  location_label text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint events_title_trimmed check (title = btrim(title)),
  constraint events_title_length check (char_length(title) between 1 and 120),
  constraint events_description_valid check (
    description is null
    or (description = btrim(description) and char_length(description) between 1 and 2000)
  ),
  constraint events_location_valid check (
    location_label is null
    or (location_label = btrim(location_label) and char_length(location_label) between 1 and 160)
  ),
  constraint events_timezone_valid check (
    timezone is null or char_length(timezone) between 1 and 64
  ),
  constraint events_ends_after_start check (ends_at > starts_at),
  constraint events_duration_sane check (ends_at - starts_at <= interval '366 days'),
  constraint events_all_day_on_utc_midnight check (
    not all_day
    or (
      extract(epoch from starts_at) % 86400 = 0
      and extract(epoch from ends_at) % 86400 = 0
    )
  )
);

create trigger events_set_updated_at
before update on public.events
for each row execute function private.set_updated_at();

create index events_family_starts_idx on public.events (family_id, starts_at);

create table public.event_participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  attendance_status text not null default 'pending',
  is_responsible boolean not null default false,
  responded_at timestamptz,
  constraint event_participants_status_valid check (
    attendance_status in ('pending', 'going', 'not_going', 'maybe')
  ),
  constraint event_participants_unique unique (event_id, user_id)
);

create index event_participants_user_id_idx on public.event_participants (user_id);

-- ---------------------------------------------------------------------------
-- A participant is always a member of the event's family. The functions below
-- check that when they write; this keeps it true when someone later leaves or is
-- removed. SECURITY DEFINER because the membership row can also disappear through
-- a cascade started by a role that has no rights on event_participants.
-- ---------------------------------------------------------------------------
create function private.remove_departed_participant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.event_participants as ep
  using public.events as e
  where ep.event_id = e.id
    and e.family_id = old.family_id
    and ep.user_id = old.user_id;
  return old;
end;
$$;

revoke all on function private.remove_departed_participant() from public;

create trigger family_members_remove_participations
after delete on public.family_members
for each row execute function private.remove_departed_participant();

-- ---------------------------------------------------------------------------
-- Row Level Security and grants
-- ---------------------------------------------------------------------------
alter table public.events enable row level security;
alter table public.event_participants enable row level security;

revoke all on table public.events from anon, authenticated;
revoke all on table public.event_participants from anon, authenticated;

grant select on table public.events to authenticated;
grant select on table public.event_participants to authenticated;

create policy "Members can read the events of their families"
on public.events for select
to authenticated
using ((select private.is_family_member(family_id)));

create policy "Members can read who takes part in their families' events"
on public.event_participants for select
to authenticated
using (
  exists (
    select 1
    from public.events as e
    where e.id = event_participants.event_id
      and (select private.is_family_member(e.family_id))
  )
);

-- ---------------------------------------------------------------------------
-- Shared by create_event and update_event: sets who takes part in an event.
--
-- People named as responsible are participants too. Everyone named must belong to
-- the family; their membership rows are locked while this runs, so nobody can be
-- removed from the family between the check and the write. People who stay keep
-- their answer; people who are new start as pending.
-- ---------------------------------------------------------------------------
create function private.set_event_participants(
  p_event_id uuid,
  p_family_id uuid,
  p_participant_ids uuid[],
  p_responsible_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_responsible uuid[] := coalesce(p_responsible_ids, '{}');
  v_everyone uuid[];
  v_members integer;
begin
  select coalesce(array_agg(distinct person), '{}')
  into v_everyone
  from unnest(coalesce(p_participant_ids, '{}') || v_responsible) as person;

  if array_position(v_everyone, null) is not null then
    raise exception 'invalid_participants';
  end if;

  perform 1
  from public.family_members as fm
  where fm.family_id = p_family_id and fm.user_id = any (v_everyone)
  order by fm.user_id
  for share;

  select count(*) into v_members
  from public.family_members as fm
  where fm.family_id = p_family_id and fm.user_id = any (v_everyone);

  if v_members <> coalesce(array_length(v_everyone, 1), 0) then
    raise exception 'invalid_participants';
  end if;

  delete from public.event_participants as ep
  where ep.event_id = p_event_id and not (ep.user_id = any (v_everyone));

  insert into public.event_participants (event_id, user_id, is_responsible)
  select p_event_id, person, person = any (v_responsible)
  from unnest(v_everyone) as person
  on conflict (event_id, user_id)
  do update set is_responsible = excluded.is_responsible;
end;
$$;

revoke all on function private.set_event_participants(uuid, uuid, uuid[], uuid[]) from public;

-- ---------------------------------------------------------------------------
-- Functions callable by signed-in users. Same conventions as the family
-- functions: SECURITY DEFINER, empty search_path, the caller comes from
-- auth.uid(), and errors carry a stable code the app maps to its own text.
-- ---------------------------------------------------------------------------

create function public.create_event(
  p_family_id uuid,
  p_title text,
  p_description text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_all_day boolean,
  p_timezone text,
  p_location_label text,
  p_participant_ids uuid[],
  p_responsible_ids uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_role text;
  v_event uuid;
begin
  select fm.role into v_role
  from public.family_members as fm
  where fm.family_id = p_family_id and fm.user_id = v_user
  for share;

  if v_role is null or v_role not in ('owner', 'admin', 'member') then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  insert into public.events (
    family_id, created_by, title, description, starts_at, ends_at, all_day, timezone,
    location_label
  )
  values (
    p_family_id,
    v_user,
    btrim(p_title),
    nullif(btrim(p_description), ''),
    p_starts_at,
    p_ends_at,
    coalesce(p_all_day, false),
    nullif(btrim(p_timezone), ''),
    nullif(btrim(p_location_label), '')
  )
  returning id into v_event;

  perform private.set_event_participants(
    v_event, p_family_id, p_participant_ids, p_responsible_ids
  );

  return v_event;
end;
$$;

create function public.update_event(
  p_event_id uuid,
  p_title text,
  p_description text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_all_day boolean,
  p_timezone text,
  p_location_label text,
  p_participant_ids uuid[],
  p_responsible_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_event public.events%rowtype;
  v_role text;
  v_all_day boolean := coalesce(p_all_day, false);
begin
  select * into v_event
  from public.events as e
  where e.id = p_event_id
  for update;

  -- An event that does not exist and one the caller may not touch look the same.
  if v_event.id is not null then
    select fm.role into v_role
    from public.family_members as fm
    where fm.family_id = v_event.family_id and fm.user_id = v_user
    for share;
  end if;

  if v_role is null or v_role not in ('owner', 'admin', 'member') then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  update public.events
  set
    title = btrim(p_title),
    description = nullif(btrim(p_description), ''),
    starts_at = p_starts_at,
    ends_at = p_ends_at,
    all_day = v_all_day,
    timezone = nullif(btrim(p_timezone), ''),
    location_label = nullif(btrim(p_location_label), '')
  where id = p_event_id;

  -- Someone who said they would come agreed to the old time, not the new one.
  if v_event.starts_at is distinct from p_starts_at
    or v_event.ends_at is distinct from p_ends_at
    or v_event.all_day is distinct from v_all_day
  then
    update public.event_participants
    set attendance_status = 'pending', responded_at = null
    where event_id = p_event_id;
  end if;

  perform private.set_event_participants(
    p_event_id, v_event.family_id, p_participant_ids, p_responsible_ids
  );
end;
$$;

create function public.delete_event(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_family uuid;
  v_role text;
begin
  select e.family_id into v_family
  from public.events as e
  where e.id = p_event_id
  for update;

  if v_family is not null then
    select fm.role into v_role
    from public.family_members as fm
    where fm.family_id = v_family and fm.user_id = v_user;
  end if;

  if v_role is null or v_role not in ('owner', 'admin', 'member') then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  delete from public.events where id = p_event_id;
end;
$$;

-- Answering is each participant's own decision: nobody can answer for someone else,
-- and a read-only member who was included can still say whether they are coming.
create function public.respond_to_event(p_event_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if p_status is null or p_status not in ('going', 'not_going', 'maybe') then
    raise exception 'invalid_attendance_status';
  end if;

  update public.event_participants
  set attendance_status = p_status, responded_at = now()
  where event_id = p_event_id and user_id = v_user;

  if not found then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.create_event(
  uuid, text, text, timestamptz, timestamptz, boolean, text, text, uuid[], uuid[]
) from public, anon;
revoke all on function public.update_event(
  uuid, text, text, timestamptz, timestamptz, boolean, text, text, uuid[], uuid[]
) from public, anon;
revoke all on function public.delete_event(uuid) from public, anon;
revoke all on function public.respond_to_event(uuid, text) from public, anon;

grant execute on function public.create_event(
  uuid, text, text, timestamptz, timestamptz, boolean, text, text, uuid[], uuid[]
) to authenticated;
grant execute on function public.update_event(
  uuid, text, text, timestamptz, timestamptz, boolean, text, text, uuid[], uuid[]
) to authenticated;
grant execute on function public.delete_event(uuid) to authenticated;
grant execute on function public.respond_to_event(uuid, text) to authenticated;
