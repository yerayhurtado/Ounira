-- Phase 1, block 3: invitations by shared code.
--
-- An owner or admin creates an invitation and receives a short code, shown once.
-- They pass it on however they like; the other person types it into the app.
--
-- Rules (see docs/SECURITY.md):
--   * Only a SHA-256 hash of the code is stored. The code cannot be recovered
--     from the database, and clients cannot read the hash.
--   * Single use, expires after 7 days, can be revoked while pending.
--   * A wrong, expired, used or revoked code all get the same answer, so the
--     response never says whether a code ever existed.
--   * Abuse protection (not plan limits): at most 20 pending invitations per
--     family, and 10 failed attempts per person per hour.
--   * Owners may invite at any role; admins only as member or viewer. The
--     invitation stops working if its creator no longer has that permission.

create extension if not exists pgcrypto with schema extensions;

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  role text not null,
  token_hash text not null,
  status text not null default 'pending',
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_by uuid references public.profiles (id) on delete set null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  -- The owner role is never handed out by invitation.
  constraint invitations_role_valid check (role in ('admin', 'member', 'viewer')),
  constraint invitations_status_valid check (status in ('pending', 'accepted', 'revoked')),
  constraint invitations_token_hash_unique unique (token_hash)
);

create index invitations_family_status_idx on public.invitations (family_id, status);

-- Failed attempts to use a code, kept only long enough to slow guessing down.
create table private.invitation_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  attempted_at timestamptz not null default now()
);

create index invitation_attempts_user_idx
on private.invitation_attempts (user_id, attempted_at);

alter table public.invitations enable row level security;
alter table private.invitation_attempts enable row level security;

revoke all on table public.invitations from anon, authenticated;
revoke all on table private.invitation_attempts from anon, authenticated;

-- Column-level: everything an owner or admin needs to list invitations, and
-- deliberately not token_hash.
grant select (id, family_id, role, status, created_by, created_at, expires_at, accepted_at)
on table public.invitations to authenticated;

create policy "Owners and admins can see their family's invitations"
on public.invitations for select
to authenticated
using ((select private.family_role(family_id)) in ('owner', 'admin'));

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- Twelve characters from Crockford's base32 alphabet (no I, L, O or U, so a code
-- read aloud or copied by hand is hard to get wrong): 60 bits from the system's
-- cryptographic generator. 256 is a multiple of 32, so every symbol is equally likely.
create function private.generate_invitation_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_alphabet constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  v_bytes bytea := extensions.gen_random_bytes(12);
  v_code text := '';
begin
  for i in 0..11 loop
    v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) & 31) + 1, 1);
  end loop;
  return v_code;
end;
$$;

-- What people type becomes what was generated: case, dashes and spaces do not
-- matter, and the letters the alphabet leaves out map to the digits they resemble.
create function private.normalize_invitation_code(p_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select translate(upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Za-z]', '', 'g')), 'OIL', '011');
$$;

create function private.hash_invitation_code(p_normalized_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(sha256(convert_to(p_normalized_code, 'UTF8')), 'hex');
$$;

-- Whether someone holding `p_actor_role` may hand out or withdraw `p_invited_role`.
create function private.can_invite_as(p_actor_role text, p_invited_role text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    p_actor_role = 'owner' and p_invited_role in ('admin', 'member', 'viewer')
    or p_actor_role = 'admin' and p_invited_role in ('member', 'viewer'),
    false
  );
$$;

revoke all on function private.generate_invitation_code() from public;
revoke all on function private.normalize_invitation_code(text) from public;
revoke all on function private.hash_invitation_code(text) from public;
revoke all on function private.can_invite_as(text, text) from public;

-- ---------------------------------------------------------------------------
-- Functions callable by signed-in users
-- ---------------------------------------------------------------------------

-- Returns the code. This is the only moment it exists outside the inviter's hands.
create function public.create_invitation(p_family_id uuid, p_role text)
returns table (invitation_id uuid, code text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_user uuid := (select auth.uid());
  v_actor_role text;
  v_code text;
  v_id uuid;
  v_expires timestamptz := now() + interval '7 days';
begin
  select fm.role into v_actor_role
  from public.family_members as fm
  where fm.family_id = p_family_id and fm.user_id = v_user;

  if not private.can_invite_as(v_actor_role, p_role) then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  -- Serializes invitation creation per family so the count below is reliable.
  perform 1 from public.families as f where f.id = p_family_id for update;

  if (
    select count(*)
    from public.invitations as i
    where i.family_id = p_family_id and i.status = 'pending' and i.expires_at > now()
  ) >= 20 then
    raise exception 'invitation_limit_reached';
  end if;

  v_code := private.generate_invitation_code();

  insert into public.invitations (family_id, role, token_hash, created_by, expires_at)
  values (p_family_id, p_role, private.hash_invitation_code(v_code), v_user, v_expires)
  returning id into v_id;

  insert into public.family_audit_log (family_id, actor_id, action, details)
  values (
    p_family_id, v_user, 'invitation_created',
    jsonb_build_object('invitation_id', v_id, 'role', p_role)
  );

  return query
  select
    v_id,
    substr(v_code, 1, 4) || '-' || substr(v_code, 5, 4) || '-' || substr(v_code, 9, 4),
    v_expires;
end;
$$;

create function public.revoke_invitation(p_invitation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_invitation public.invitations%rowtype;
  v_actor_role text;
begin
  select * into v_invitation
  from public.invitations as i
  where i.id = p_invitation_id
  for update;

  select fm.role into v_actor_role
  from public.family_members as fm
  where fm.family_id = v_invitation.family_id and fm.user_id = v_user;

  -- An unknown invitation and one the caller may not touch look the same.
  if v_invitation.id is null or not private.can_invite_as(v_actor_role, v_invitation.role) then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  -- Already used or already revoked: nothing left to do.
  if v_invitation.status <> 'pending' then
    return;
  end if;

  update public.invitations
  set status = 'revoked', revoked_at = now()
  where id = p_invitation_id;

  insert into public.family_audit_log (family_id, actor_id, action, details)
  values (
    v_invitation.family_id, v_user, 'invitation_revoked',
    jsonb_build_object('invitation_id', v_invitation.id, 'role', v_invitation.role)
  );
end;
$$;

-- Answers with a status instead of raising an error, because an error would roll
-- back the record of the failed attempt that the throttle depends on.
--
--   joined          the caller is now a member; family_id says where
--   already_member  the caller already belonged; the invitation is left unused
--   invalid         wrong, expired, used or revoked: deliberately indistinguishable
--   rate_limited    too many failed attempts in the last hour
create function public.accept_invitation(p_code text)
returns table (status text, family_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_user uuid := (select auth.uid());
  v_code text;
  v_invitation public.invitations%rowtype;
  v_creator_role text;
  v_joined integer;
begin
  if v_user is null then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  -- One attempt at a time per person, so parallel requests cannot outrun the count.
  perform 1 from public.profiles as p where p.id = v_user for update;

  delete from private.invitation_attempts as a
  where a.user_id = v_user and a.attempted_at < now() - interval '1 day';

  if (
    select count(*)
    from private.invitation_attempts as a
    where a.user_id = v_user and a.attempted_at > now() - interval '1 hour'
  ) >= 10 then
    return query select 'rate_limited'::text, null::uuid;
    return;
  end if;

  v_code := private.normalize_invitation_code(left(p_code, 64));

  if char_length(v_code) = 12 then
    select * into v_invitation
    from public.invitations as i
    where i.token_hash = private.hash_invitation_code(v_code)
    for update;
  end if;

  if v_invitation.id is not null then
    select fm.role into v_creator_role
    from public.family_members as fm
    where fm.family_id = v_invitation.family_id and fm.user_id = v_invitation.created_by;
  end if;

  if v_invitation.id is null
    or v_invitation.status <> 'pending'
    or v_invitation.expires_at <= now()
    -- The person who issued it has since left, been removed or lost the permission.
    or not private.can_invite_as(v_creator_role, v_invitation.role)
  then
    insert into private.invitation_attempts (user_id) values (v_user);
    return query select 'invalid'::text, null::uuid;
    return;
  end if;

  insert into public.family_members (family_id, user_id, role)
  values (v_invitation.family_id, v_user, v_invitation.role)
  on conflict on constraint family_members_unique_membership do nothing;
  get diagnostics v_joined = row_count;

  if v_joined = 0 then
    return query select 'already_member'::text, v_invitation.family_id;
    return;
  end if;

  update public.invitations
  set status = 'accepted', accepted_by = v_user, accepted_at = now()
  where id = v_invitation.id;

  insert into public.family_audit_log (family_id, actor_id, action, target_user_id, details)
  values (
    v_invitation.family_id, v_user, 'invitation_accepted', v_user,
    jsonb_build_object(
      'invitation_id', v_invitation.id,
      'role', v_invitation.role,
      'invited_by', v_invitation.created_by
    )
  );

  return query select 'joined'::text, v_invitation.family_id;
end;
$$;

revoke all on function public.create_invitation(uuid, text) from public, anon;
revoke all on function public.revoke_invitation(uuid) from public, anon;
revoke all on function public.accept_invitation(text) from public, anon;

grant execute on function public.create_invitation(uuid, text) to authenticated;
grant execute on function public.revoke_invitation(uuid) to authenticated;
grant execute on function public.accept_invitation(text) to authenticated;
