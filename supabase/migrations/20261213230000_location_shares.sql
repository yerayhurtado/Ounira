-- Location of the people a family looks after.
--
-- A child or an elder (see the member kinds) shares where they are with the adults
-- of the family, all the time, from their own phone. Adults do not share.
--
-- The rules (docs/SECURITY.md, section 7):
--   * Sharing starts on the person's own device, by the person: nobody can start it
--     or send a position for someone else, whatever their role. An adult decides who
--     is a child or an elder; the phone in that person's hand is what shares.
--   * Only the adults of that family can see it, and the person themselves.
--   * An elder can pause and resume. A child cannot: for a child it ends when an
--     adult changes their kind back, or when they leave the family.
--   * Only the latest position is kept: one row per person and family, and each new
--     position overwrites the last. No trail exists to read.
--   * Pausing erases the position. Becoming an adult again, or leaving the family,
--     deletes the row.
create table public.location_shares (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  started_at timestamptz not null default now(),
  -- Set while an elder has paused sharing.
  paused_at timestamptz,
  -- The latest position, absent until the device reports one.
  latitude double precision,
  longitude double precision,
  accuracy_meters double precision,
  recorded_at timestamptz,
  constraint location_shares_one_per_family unique (family_id, user_id),
  constraint location_shares_position_complete check (
    (latitude is null and longitude is null and accuracy_meters is null and recorded_at is null)
    or (latitude is not null and longitude is not null and recorded_at is not null)
  ),
  constraint location_shares_no_position_while_paused check (
    paused_at is null or latitude is null
  ),
  constraint location_shares_latitude_valid check (latitude is null or latitude between -90 and 90),
  constraint location_shares_longitude_valid check (
    longitude is null or longitude between -180 and 180
  ),
  constraint location_shares_accuracy_valid check (
    accuracy_meters is null or accuracy_meters >= 0
  )
);

create index location_shares_user_id_idx on public.location_shares (user_id);

-- A person who leaves a family, or is removed from it, stops sharing with it.
create function private.end_departed_location_share()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.location_shares as ls
  where ls.family_id = old.family_id and ls.user_id = old.user_id;
  return old;
end;
$$;

revoke all on function private.end_departed_location_share() from public;

create trigger family_members_end_location_share
after delete on public.family_members
for each row execute function private.end_departed_location_share();

-- A person who becomes one of the adults is no longer watched over: the share goes,
-- and the position with it.
create function private.end_adult_location_share()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.location_shares as ls
  where ls.family_id = new.family_id and ls.user_id = new.user_id;
  return new;
end;
$$;

revoke all on function private.end_adult_location_share() from public;

create trigger family_members_end_adult_location_share
after update of kind on public.family_members
for each row
when (new.kind = 'adult' and old.kind is distinct from 'adult')
execute function private.end_adult_location_share();

-- ---------------------------------------------------------------------------
-- Row Level Security and grants
-- ---------------------------------------------------------------------------
alter table public.location_shares enable row level security;

revoke all on table public.location_shares from anon, authenticated;
grant select on table public.location_shares to authenticated;

create policy "The person and the adults of the family can read a share"
on public.location_shares for select
to authenticated
using (user_id = (select auth.uid()) or (select private.is_family_adult(family_id)));

-- ---------------------------------------------------------------------------
-- Functions
-- ---------------------------------------------------------------------------

-- Starts sharing the caller's location with the adults of one of their families, or
-- resumes it after a pause. Only for someone the family looks after.
create function public.start_location_share(p_family_id uuid)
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
    where fm.family_id = p_family_id
      and fm.user_id = v_user
      and fm.kind in ('child', 'elder')
  ) then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  insert into public.location_shares (family_id, user_id)
  values (p_family_id, v_user)
  on conflict (family_id, user_id) do update set paused_at = null;
end;
$$;

-- Pauses the caller's sharing with a family and erases the position kept for it.
-- An elder's right; a child cannot pause.
create function public.pause_location_share(p_family_id uuid)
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
    where fm.family_id = p_family_id
      and fm.user_id = v_user
      and fm.kind = 'elder'
  ) then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  update public.location_shares
  set
    paused_at = now(),
    latitude = null,
    longitude = null,
    accuracy_meters = null,
    recorded_at = null
  where family_id = p_family_id and user_id = v_user and paused_at is null;
end;
$$;

-- Records where the caller is now, on every share of theirs that is running,
-- replacing the position before it. The time is the server's. Returns how many
-- shares took it: zero tells the device it has nothing to feed.
create function public.publish_location(
  p_latitude double precision,
  p_longitude double precision,
  p_accuracy_meters double precision
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_count integer;
begin
  if v_user is null then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  if p_latitude is null or p_longitude is null
    or p_latitude not between -90 and 90
    or p_longitude not between -180 and 180
    or (p_accuracy_meters is not null and p_accuracy_meters < 0)
  then
    raise exception 'invalid_location';
  end if;

  update public.location_shares
  set
    latitude = p_latitude,
    longitude = p_longitude,
    accuracy_meters = p_accuracy_meters,
    recorded_at = now()
  where user_id = v_user and paused_at is null;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.start_location_share(uuid) from public, anon;
revoke all on function public.pause_location_share(uuid) from public, anon;
revoke all on function public.publish_location(double precision, double precision, double precision)
  from public, anon;

grant execute on function public.start_location_share(uuid) to authenticated;
grant execute on function public.pause_location_share(uuid) to authenticated;
grant execute on function public.publish_location(double precision, double precision, double precision)
  to authenticated;
