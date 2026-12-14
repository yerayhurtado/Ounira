-- What a family looks after, and shared custody. Decided 2026-12-14.
--
-- A family says who it looks after when it is created: children, elders, and whether
-- the custody of the children is shared between two homes. It can say several, and
-- change it later. Nothing is assumed from it about who is in the family; it turns on
-- what is useful to that family, and shared custody turns on the rest of this file.
--
-- Custody is written down as a pattern that repeats: for each day of a cycle of one,
-- two or four weeks, which adult of the family has the children. One pattern per
-- family, for all its children. Any adult of the family who writes can change it, the
-- other adults are told, and the row says who changed it last and when.
--
-- What custody changes:
--   * The news about a child's medication (it is time, nobody confirmed, not taken,
--     run out, to buy) goes to whoever has the children that day and not to the
--     other adults. Everybody still sees it in the app.
--   * Repeating events can leave "whoever has the children that day" in charge
--     (see the next migration).
-- What it does not change: where a child is can be seen by every adult of the family,
-- on any day. That was asked and decided as it is.

-- ---------------------------------------------------------------------------
-- What the family looks after
-- ---------------------------------------------------------------------------
alter table public.families
  add column cares_for text[] not null default '{}',
  add constraint families_cares_for_valid check (
    cares_for <@ array['children', 'elders', 'shared_custody']
  );

comment on column public.families.cares_for is
  'Who the family says it looks after. Several at once; shared_custody turns custody on.';

-- Changed like the name: by whoever may manage the family, which the policy decides.
grant update (cares_for) on table public.families to authenticated;

drop function public.create_family(text);

create function public.create_family(p_name text, p_cares_for text[] default '{}')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_family uuid;
begin
  if v_user is null then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  -- Abuse protection, not a plan limit: far above any real use, low enough that a
  -- script cannot fill the database. Locking the profile makes the count reliable
  -- when the same person sends several requests at once.
  perform 1 from public.profiles as p where p.id = v_user for update;
  if (
    select count(*)
    from public.family_members as fm
    where fm.user_id = v_user and fm.role = 'owner'
  ) >= 50 then
    raise exception 'family_limit_reached';
  end if;

  insert into public.families (name, created_by, cares_for)
  values (
    btrim(p_name),
    v_user,
    coalesce((select array_agg(distinct c order by c) from unnest(p_cares_for) as c), '{}')
  )
  returning id into v_family;

  insert into public.family_members (family_id, user_id, role)
  values (v_family, v_user, 'owner');

  insert into public.family_audit_log (family_id, actor_id, action, target_user_id)
  values (v_family, v_user, 'family_created', v_user);

  return v_family;
end;
$$;

revoke all on function public.create_family(text, text[]) from public, anon;
grant execute on function public.create_family(text, text[]) to authenticated;

-- ---------------------------------------------------------------------------
-- Custody
-- ---------------------------------------------------------------------------
create table public.custody_schedules (
  family_id uuid primary key references public.families (id) on delete cascade,
  -- The first day of the cycle. Day n of the pattern is this day plus n, and it
  -- repeats from there in both directions.
  starts_on date not null,
  weeks smallint not null,
  -- Who has the children on each day of the cycle. Null: nobody written down.
  days uuid[] not null,
  -- The clock that decides which day it is.
  timezone text not null default 'UTC',
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint custody_weeks_valid check (weeks in (1, 2, 4)),
  constraint custody_days_fill_cycle check (cardinality(days) = weeks * 7)
);

comment on table public.custody_schedules is
  'Which adult has the children on each day of a repeating cycle, for a family that shares custody.';

alter table public.custody_schedules enable row level security;

revoke all on public.custody_schedules from anon, authenticated;
grant select on public.custody_schedules to authenticated;

-- Between the adults: it is their arrangement.
create policy "The adults of the family read its custody"
on public.custody_schedules for select
to authenticated
using ((select private.is_family_adult(family_id)));

-- Who has the children of a family at a moment. Null when the family does not share
-- custody, has not written it down, has nobody down for that day, or the person it
-- names is no longer one of its adults.
create function private.custodian(p_family_id uuid, p_at timestamptz)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select today.adult
  from public.custody_schedules as cs
  join public.families as f on f.id = cs.family_id
  cross join lateral (
    select cs.days[
      (((((p_at at time zone cs.timezone)::date - cs.starts_on) % (cs.weeks * 7))
        + cs.weeks * 7) % (cs.weeks * 7)) + 1
    ] as adult
  ) as today
  where cs.family_id = p_family_id
    and 'shared_custody' = any (f.cares_for)
    and exists (
      select 1 from public.family_members as fm
      where fm.family_id = cs.family_id and fm.user_id = today.adult and fm.kind = 'adult'
    );
$$;

revoke all on function private.custodian(uuid, timestamptz) from public;

-- An adult who leaves the family, or stops being one of its adults, no longer has the
-- children on any day: those days are left with nobody written down.
create function private.clear_departed_custody()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' or new.kind <> 'adult' then
    update public.custody_schedules
    set days = array_replace(days, old.user_id, null)
    where family_id = old.family_id and old.user_id = any (days);
  end if;
  return null;
end;
$$;

revoke all on function private.clear_departed_custody() from public;

create trigger family_members_clear_custody
after delete or update of kind on public.family_members
for each row execute function private.clear_departed_custody();

alter table public.notifications drop constraint notifications_type_valid;
alter table public.notifications add constraint notifications_type_valid check (
  type in (
    'event_added', 'event_assigned', 'event_needs_carer',
    'event_changed', 'event_cancelled', 'event_reminder',
    'event_response', 'event_charge_taken',
    'location_started', 'location_paused', 'location_resumed',
    'check_in_bad', 'check_in_reminder',
    'intake_due', 'intake_due_child', 'intake_skipped', 'intake_unconfirmed',
    'medication_ran_out', 'medication_buy', 'medication_restocked',
    'member_joined', 'role_changed', 'kind_changed', 'custody_changed'
  )
);

-- Writes the custody of a family down, in place of what was there. Any adult of the
-- family whose role writes may; the others are told who changed it.
create function public.save_custody(
  p_family_id uuid,
  p_starts_on date,
  p_weeks integer,
  p_days uuid[],
  p_timezone text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_adult uuid;
begin
  if not exists (
    select 1 from public.family_members as fm
    where fm.family_id = p_family_id
      and fm.user_id = v_user
      and fm.kind = 'adult'
      and fm.role in ('owner', 'admin', 'member')
  ) then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.families as f
    where f.id = p_family_id and 'shared_custody' = any (f.cares_for)
  ) then
    raise exception 'custody_not_shared';
  end if;

  if p_starts_on is null
    or p_weeks is null or p_weeks not in (1, 2, 4)
    or p_days is null or cardinality(p_days) <> p_weeks * 7
    or exists (
      select 1 from unnest(p_days) as d
      where d is not null and not exists (
        select 1 from public.family_members as fm
        where fm.family_id = p_family_id and fm.user_id = d and fm.kind = 'adult'
      )
    )
  then
    raise exception 'invalid_custody';
  end if;

  insert into public.custody_schedules
    (family_id, starts_on, weeks, days, timezone, updated_by, updated_at)
  values
    (p_family_id, p_starts_on, p_weeks, p_days, private.known_timezone(p_timezone), v_user, now())
  on conflict (family_id) do update
  set
    starts_on = excluded.starts_on,
    weeks = excluded.weeks,
    days = excluded.days,
    timezone = excluded.timezone,
    updated_by = excluded.updated_by,
    updated_at = excluded.updated_at;

  for v_adult in
    select fm.user_id
    from public.family_members as fm
    where fm.family_id = p_family_id and fm.kind = 'adult' and fm.user_id <> v_user
  loop
    perform private.notify(
      v_adult,
      p_family_id,
      'custody_changed',
      jsonb_build_object('actor_name', private.display_name_of(v_user))
    );
  end loop;
end;
$$;

revoke all on function public.save_custody(uuid, date, integer, uuid[], text) from public, anon;
grant execute on function public.save_custody(uuid, date, integer, uuid[], text) to authenticated;

-- ---------------------------------------------------------------------------
-- A child's medication is the news of whoever has the children that day
-- ---------------------------------------------------------------------------
create or replace function private.notify_adults(
  p_family_id uuid,
  p_about uuid,
  p_type text,
  p_data jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_adult uuid;
  v_only uuid;
begin
  -- Where custody is shared, what there is to know about a child's medication today
  -- is for whoever has the children today. With no custody written down, or nobody
  -- down for today, it is for every adult as before.
  if private.notification_category(p_type) = 'medication'
    and exists (
      select 1 from public.family_members as fm
      where fm.family_id = p_family_id and fm.user_id = p_about and fm.kind = 'child'
    )
  then
    v_only := private.custodian(p_family_id, now());
  end if;

  for v_adult in
    select fm.user_id
    from public.family_members as fm
    where fm.family_id = p_family_id
      and fm.kind = 'adult'
      and fm.user_id <> p_about
      and fm.user_id is distinct from v_actor
      and (v_only is null or fm.user_id = v_only)
  loop
    perform private.notify(
      v_adult,
      p_family_id,
      p_type,
      p_data || jsonb_build_object('user_id', p_about, 'name', private.display_name_of(p_about))
    );
  end loop;
end;
$$;
