-- Phase 1, block 2: families, membership and roles.
--
-- Reads go through Row Level Security. Every change to membership goes through a
-- function in this file that checks the caller's role, so there is exactly one place
-- where each rule lives. Clients have no INSERT, UPDATE or DELETE on membership.
--
-- Role rules (see docs/SECURITY.md):
--   owner   exactly one per family; full administration; cannot leave or be removed
--   admin   renames the family; manages members and viewers only
--   member  participates; cannot administer
--   viewer  read-only

create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  avatar_url text,
  -- No ON DELETE action: an account that created a family cannot be deleted until
  -- the account-deletion and ownership-transfer policy is defined.
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint families_name_trimmed check (name = btrim(name)),
  constraint families_name_length check (char_length(name) between 1 and 80)
);

create trigger families_set_updated_at
before update on public.families
for each row execute function private.set_updated_at();

create table public.family_members (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null,
  joined_at timestamptz not null default now(),
  constraint family_members_role_valid check (role in ('owner', 'admin', 'member', 'viewer')),
  constraint family_members_unique_membership unique (family_id, user_id)
);

create unique index family_members_single_owner
on public.family_members (family_id)
where role = 'owner';

create index family_members_user_id_idx on public.family_members (user_id);

-- Record of membership changes. Written only by the functions below and not
-- readable by clients yet: who may review it is an open product decision.
create table public.family_audit_log (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  target_user_id uuid references public.profiles (id) on delete set null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index family_audit_log_family_idx on public.family_audit_log (family_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Membership helpers for policies.
--
-- SECURITY DEFINER so that a policy on family_members can ask "is the caller a
-- member?" without recursing into the same policy. They only ever answer about the
-- calling user (auth.uid()), so they cannot be used to probe other people.
-- ---------------------------------------------------------------------------
grant usage on schema private to authenticated;

create function private.family_role(p_family_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select fm.role
  from public.family_members as fm
  where fm.family_id = p_family_id
    and fm.user_id = (select auth.uid());
$$;

create function private.is_family_member(p_family_id uuid)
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
  );
$$;

revoke all on function private.family_role(uuid) from public;
revoke all on function private.is_family_member(uuid) from public;
grant execute on function private.family_role(uuid) to authenticated;
grant execute on function private.is_family_member(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security and grants
-- ---------------------------------------------------------------------------
alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.family_audit_log enable row level security;

revoke all on table public.families from anon, authenticated;
revoke all on table public.family_members from anon, authenticated;
revoke all on table public.family_audit_log from anon, authenticated;

grant select on table public.families to authenticated;
grant update (name) on table public.families to authenticated;
grant select on table public.family_members to authenticated;

create policy "Members can read their families"
on public.families for select
to authenticated
using ((select private.is_family_member(id)));

create policy "Owners and admins can rename their family"
on public.families for update
to authenticated
using ((select private.family_role(id)) in ('owner', 'admin'))
with check ((select private.family_role(id)) in ('owner', 'admin'));

create policy "Members can read the roster of their families"
on public.family_members for select
to authenticated
using ((select private.is_family_member(family_id)));

-- ---------------------------------------------------------------------------
-- Functions callable by signed-in users.
--
-- All are SECURITY DEFINER with an empty search_path: they run as the owner to
-- write tables the caller cannot, and each one starts by establishing who the
-- caller is and what role they hold. Errors carry a stable code in the message
-- ('not_authorized', 'owner_cannot_leave', ...) that the app maps to its own text.
-- ---------------------------------------------------------------------------

create function public.create_family(p_name text)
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

  insert into public.families (name, created_by)
  values (btrim(p_name), v_user)
  returning id into v_family;

  insert into public.family_members (family_id, user_id, role)
  values (v_family, v_user, 'owner');

  insert into public.family_audit_log (family_id, actor_id, action, target_user_id)
  values (v_family, v_user, 'family_created', v_user);

  return v_family;
end;
$$;

-- The roster with the only profile fields other members are allowed to see.
create function public.get_family_members(p_family_id uuid)
returns table (
  user_id uuid,
  role text,
  joined_at timestamptz,
  display_name text,
  avatar_url text
)
language sql
stable
security definer
set search_path = ''
as $$
  select fm.user_id, fm.role, fm.joined_at, p.display_name, p.avatar_url
  from public.family_members as fm
  join public.profiles as p on p.id = fm.user_id
  where fm.family_id = p_family_id
    and (select private.is_family_member(p_family_id));
$$;

create function public.update_member_role(p_family_id uuid, p_user_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_actor_role text;
  v_target_role text;
begin
  -- Lock both memberships, always in the same order, before reading either role.
  -- The decision is then made on roles that cannot change underneath it, and two
  -- people acting on each other at the same moment cannot deadlock.
  perform 1
  from public.family_members as fm
  where fm.family_id = p_family_id and fm.user_id in (v_user, p_user_id)
  order by fm.user_id
  for update;

  select fm.role into v_actor_role
  from public.family_members as fm
  where fm.family_id = p_family_id and fm.user_id = v_user;

  select fm.role into v_target_role
  from public.family_members as fm
  where fm.family_id = p_family_id and fm.user_id = p_user_id;

  if v_actor_role is null
    or v_target_role is null
    or p_user_id = v_user
    or v_target_role = 'owner'
    or p_role is null
    or p_role not in ('admin', 'member', 'viewer')
    or not (
      v_actor_role = 'owner'
      or (
        v_actor_role = 'admin'
        and v_target_role in ('member', 'viewer')
        and p_role in ('member', 'viewer')
      )
    )
  then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  update public.family_members
  set role = p_role
  where family_id = p_family_id and user_id = p_user_id;

  insert into public.family_audit_log (family_id, actor_id, action, target_user_id, details)
  values (
    p_family_id, v_user, 'member_role_changed', p_user_id,
    jsonb_build_object('from', v_target_role, 'to', p_role)
  );
end;
$$;

create function public.remove_family_member(p_family_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_actor_role text;
  v_target_role text;
begin
  -- Lock both memberships, always in the same order, before reading either role.
  -- The decision is then made on roles that cannot change underneath it, and two
  -- people acting on each other at the same moment cannot deadlock.
  perform 1
  from public.family_members as fm
  where fm.family_id = p_family_id and fm.user_id in (v_user, p_user_id)
  order by fm.user_id
  for update;

  select fm.role into v_actor_role
  from public.family_members as fm
  where fm.family_id = p_family_id and fm.user_id = v_user;

  select fm.role into v_target_role
  from public.family_members as fm
  where fm.family_id = p_family_id and fm.user_id = p_user_id;

  if v_actor_role is null
    or v_target_role is null
    or p_user_id = v_user
    or v_target_role = 'owner'
    or not (
      v_actor_role = 'owner'
      or (v_actor_role = 'admin' and v_target_role in ('member', 'viewer'))
    )
  then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  delete from public.family_members
  where family_id = p_family_id and user_id = p_user_id;

  insert into public.family_audit_log (family_id, actor_id, action, target_user_id, details)
  values (
    p_family_id, v_user, 'member_removed', p_user_id,
    jsonb_build_object('role', v_target_role)
  );
end;
$$;

create function public.leave_family(p_family_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_role text;
begin
  select fm.role into v_role
  from public.family_members as fm
  where fm.family_id = p_family_id and fm.user_id = v_user
  for update;

  if v_role is null then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  -- Until ownership transfer exists, the owner leaving would orphan the family.
  if v_role = 'owner' then
    raise exception 'owner_cannot_leave';
  end if;

  delete from public.family_members
  where family_id = p_family_id and user_id = v_user;

  insert into public.family_audit_log (family_id, actor_id, action, target_user_id, details)
  values (p_family_id, v_user, 'member_left', v_user, jsonb_build_object('role', v_role));
end;
$$;

revoke all on function public.create_family(text) from public, anon;
revoke all on function public.get_family_members(uuid) from public, anon;
revoke all on function public.update_member_role(uuid, uuid, text) from public, anon;
revoke all on function public.remove_family_member(uuid, uuid) from public, anon;
revoke all on function public.leave_family(uuid) from public, anon;

grant execute on function public.create_family(text) to authenticated;
grant execute on function public.get_family_members(uuid) to authenticated;
grant execute on function public.update_member_role(uuid, uuid, text) to authenticated;
grant execute on function public.remove_family_member(uuid, uuid) to authenticated;
grant execute on function public.leave_family(uuid) to authenticated;
