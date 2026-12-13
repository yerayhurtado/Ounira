-- Phase 1, block 1: user profiles.
--
-- A profile is created automatically for every new auth user. People can read and
-- edit only their own row. Other family members see a limited subset of fields
-- through a dedicated function added with the families migration.

-- Helpers and trigger functions live here, outside the schemas the Data API exposes,
-- so they can never be called directly by a client.
create schema if not exists private;
revoke all on schema private from public;

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  avatar_url text,
  locale text not null default 'en',
  timezone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_display_name_trimmed check (display_name = btrim(display_name)),
  constraint profiles_display_name_length check (char_length(display_name) between 1 and 80),
  constraint profiles_locale_supported check (locale in ('es', 'ca', 'en')),
  constraint profiles_timezone_length check (timezone is null or char_length(timezone) <= 64)
);

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function private.set_updated_at();

alter table public.profiles enable row level security;

-- Start from no access and grant only what the app needs. `avatar_url` is not
-- writable yet: it stays locked until avatars are stored in our own bucket, so a
-- member cannot point it at an arbitrary external URL.
revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (display_name, locale, timezone) on table public.profiles to authenticated;

create policy "Users can read their own profile"
on public.profiles for select
to authenticated
using (id = (select auth.uid()));

create policy "Users can update their own profile"
on public.profiles for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

-- SECURITY DEFINER: runs as the table owner because the signing-up user has no
-- INSERT privilege on profiles. The metadata it reads is supplied by the client at
-- sign-up, so every value is validated or replaced with a safe default here.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := nullif(btrim(new.raw_user_meta_data ->> 'display_name'), '');
  v_locale text := new.raw_user_meta_data ->> 'locale';
  v_timezone text := new.raw_user_meta_data ->> 'timezone';
begin
  insert into public.profiles (id, display_name, locale, timezone)
  values (
    new.id,
    btrim(left(coalesce(v_name, 'Member'), 80)),
    case when v_locale in ('es', 'ca', 'en') then v_locale else 'en' end,
    (select tz.name from pg_catalog.pg_timezone_names as tz where tz.name = v_timezone)
  );
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_user();
