-- Profile photos.
--
-- A person can give their profile a photo. It lives in a private bucket, in a folder
-- named after them, and can be seen by them and by the people they share a family
-- with, and by nobody else. The profile keeps the path of the photo inside the
-- bucket, never an address on the internet.

-- The column was reserved as `avatar_url` and never writable. What it holds is a path.
update public.profiles set avatar_url = null where avatar_url is not null;
alter table public.profiles rename column avatar_url to avatar_path;

comment on column public.profiles.avatar_path is
  'Path of the profile photo inside the private "avatars" bucket: <user id>/<name>.jpg.';

-- A profile can only point at a photo in its owner's own folder.
alter table public.profiles
  add constraint profiles_avatar_path_own check (
    avatar_path is null
    or avatar_path ~ ('^' || id::text || '/[a-z0-9-]{8,64}[.]jpg$')
  );

grant update (avatar_path) on table public.profiles to authenticated;

-- Private: nothing in it has a public address. Small JPEG files only; the app sends
-- a 512-pixel square.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 524288, array['image/jpeg'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Whether the caller and the given person belong to at least one family together.
-- The person arrives as text because it is read from a file's folder name, which
-- anyone can try to make up.
create function private.shares_family_with(p_user_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.family_members as mine
    join public.family_members as theirs on theirs.family_id = mine.family_id
    where mine.user_id = (select auth.uid())
      and theirs.user_id::text = p_user_id
  );
$$;

revoke all on function private.shares_family_with(text) from public;
grant execute on function private.shares_family_with(text) to authenticated;

create policy "People add photos to their own avatar folder"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'avatars'
  and name ~ ('^' || (select auth.uid())::text || '/[a-z0-9-]{8,64}[.]jpg$')
);

create policy "People see their own photo and those of their families"
on storage.objects for select
to authenticated
using (
  bucket_id = 'avatars'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or private.shares_family_with((storage.foldername(name))[1])
  )
);

-- No update policy: a photo is never overwritten. A new one is a new file, and the
-- old one is deleted.
create policy "People delete photos from their own avatar folder"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

-- The roster carries the path of each person's photo. The shape of the result
-- changes, so the function is replaced, not altered.
drop function public.get_family_members(uuid);

create function public.get_family_members(p_family_id uuid)
returns table (
  user_id uuid,
  role text,
  kind text,
  joined_at timestamptz,
  display_name text,
  avatar_path text
)
language sql
stable
security definer
set search_path = ''
as $$
  select fm.user_id, fm.role, fm.kind, fm.joined_at, p.display_name, p.avatar_path
  from public.family_members as fm
  join public.profiles as p on p.id = fm.user_id
  where fm.family_id = p_family_id
    and (select private.is_family_member(p_family_id));
$$;

revoke all on function public.get_family_members(uuid) from public, anon;
grant execute on function public.get_family_members(uuid) to authenticated;
