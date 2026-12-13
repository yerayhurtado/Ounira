-- Kinds of member: the place each person has in a family when it comes to care.
--
--   adult  looks after others. The default, and what every owner and admin is.
--   child  a minor the family looks after.
--   elder  an older person the family looks after.
--
-- The kind is separate from the role. The role says what a person may change in
-- the family; the kind says whether the family watches over them. It belongs to the
-- membership, not to the person: someone can be looked after in one family and be
-- one of the adults in another.
--
-- Rules:
--   * Only the owner and admins change kinds, with the same reach they have over
--     roles: the owner over everyone else, an admin over members and viewers.
--   * Nobody changes their own kind, and the owner is always an adult, so a family
--     always has an adult.
--   * A child or an elder cannot administer the family: they are members or viewers.
alter table public.family_members
  add column kind text not null default 'adult';

alter table public.family_members
  add constraint family_members_kind_valid check (kind in ('adult', 'child', 'elder')),
  add constraint family_members_dependents_do_not_administer check (
    kind = 'adult' or role in ('member', 'viewer')
  );

-- Whether the caller is one of the adults of the family. Used by Row Level Security
-- wherever something is for the people who look after others.
create function private.is_family_adult(p_family_id uuid)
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
      and fm.kind = 'adult'
  );
$$;

revoke all on function private.is_family_adult(uuid) from public;
grant execute on function private.is_family_adult(uuid) to authenticated;

-- The roster now says each person's kind. The shape of the result changes, so the
-- function is replaced, not altered.
drop function public.get_family_members(uuid);

create function public.get_family_members(p_family_id uuid)
returns table (
  user_id uuid,
  role text,
  kind text,
  joined_at timestamptz,
  display_name text,
  avatar_url text
)
language sql
stable
security definer
set search_path = ''
as $$
  select fm.user_id, fm.role, fm.kind, fm.joined_at, p.display_name, p.avatar_url
  from public.family_members as fm
  join public.profiles as p on p.id = fm.user_id
  where fm.family_id = p_family_id
    and (select private.is_family_member(p_family_id));
$$;

create function public.set_member_kind(p_family_id uuid, p_user_id uuid, p_kind text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_actor_role text;
  v_target_role text;
  v_target_kind text;
begin
  -- Same locking as a role change: both memberships, always in the same order.
  perform 1
  from public.family_members as fm
  where fm.family_id = p_family_id and fm.user_id in (v_user, p_user_id)
  order by fm.user_id
  for update;

  select fm.role into v_actor_role
  from public.family_members as fm
  where fm.family_id = p_family_id and fm.user_id = v_user;

  select fm.role, fm.kind into v_target_role, v_target_kind
  from public.family_members as fm
  where fm.family_id = p_family_id and fm.user_id = p_user_id;

  if v_actor_role is null
    or v_target_role is null
    or p_user_id = v_user
    or v_target_role = 'owner'
    or p_kind is null
    or p_kind not in ('adult', 'child', 'elder')
    or not (
      v_actor_role = 'owner'
      or (v_actor_role = 'admin' and v_target_role in ('member', 'viewer'))
    )
  then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  if p_kind <> 'adult' and v_target_role not in ('member', 'viewer') then
    raise exception 'dependent_cannot_administer';
  end if;

  if p_kind = v_target_kind then
    return;
  end if;

  update public.family_members
  set kind = p_kind
  where family_id = p_family_id and user_id = p_user_id;

  insert into public.family_audit_log (family_id, actor_id, action, target_user_id, details)
  values (
    p_family_id, v_user, 'member_kind_changed', p_user_id,
    jsonb_build_object('from', v_target_kind, 'to', p_kind)
  );
end;
$$;

revoke all on function public.get_family_members(uuid) from public, anon;
revoke all on function public.set_member_kind(uuid, uuid, text) from public, anon;

grant execute on function public.get_family_members(uuid) to authenticated;
grant execute on function public.set_member_kind(uuid, uuid, text) to authenticated;
