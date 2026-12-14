-- Deleting a family. Decided 2026-12-14.
--
-- The owner of a family can delete it. Everything the family holds goes with it and
-- cannot be brought back: its events, its medicines and what was taken, where its
-- children and elders are, how its elders said they were, its custody, its
-- invitations, its news, and every membership. The people keep their accounts and any
-- other family they are in.
--
-- It is the owner's alone, and it has to be meant: the function asks for the family's
-- name, written again, and refuses anything else. The others are told afterwards, by
-- name of the family, since the family they would open no longer exists.

alter table public.notifications drop constraint notifications_type_valid;
alter table public.notifications add constraint notifications_type_valid check (
  type in (
    'event_added', 'event_assigned', 'event_needs_carer',
    'event_changed', 'event_cancelled', 'event_reminder',
    'event_response', 'event_charge_taken',
    'series_added', 'series_changed', 'series_cancelled',
    'location_started', 'location_paused', 'location_resumed',
    'check_in_bad', 'check_in_reminder',
    'intake_due', 'intake_due_child', 'intake_skipped', 'intake_unconfirmed',
    'medication_ran_out', 'medication_buy', 'medication_restocked',
    'member_joined', 'role_changed', 'kind_changed', 'custody_changed',
    'family_deleted'
  )
);

create function public.delete_family(p_family_id uuid, p_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_name text;
  v_others uuid[];
  v_person uuid;
begin
  -- Locked first, so that nobody joins or is written to a family that is going.
  select f.name into v_name
  from public.families as f
  where f.id = p_family_id
  for update;

  if v_name is null or not exists (
    select 1 from public.family_members as fm
    where fm.family_id = p_family_id and fm.user_id = v_user and fm.role = 'owner'
  ) then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  if p_name is null or lower(btrim(p_name)) <> lower(v_name) then
    raise exception 'family_name_mismatch';
  end if;

  select coalesce(array_agg(fm.user_id), '{}') into v_others
  from public.family_members as fm
  where fm.family_id = p_family_id and fm.user_id <> v_user;

  -- What the family holds is removed in order, and quietly: nobody is told of each
  -- event that goes, and nothing is redrawn or handed over on the way out.
  perform set_config('ounira.quiet', 'on', true);
  perform set_config('ounira.series_writing', 'on', true);

  delete from public.custody_schedules where family_id = p_family_id;
  delete from public.event_series where family_id = p_family_id;
  delete from public.events where family_id = p_family_id;
  delete from public.medication_intakes where family_id = p_family_id;
  delete from public.medications where family_id = p_family_id;
  delete from public.daily_check_ins where family_id = p_family_id;
  delete from public.location_shares where family_id = p_family_id;
  -- The memberships, the invitations, the family's own news and its log go with it.
  delete from public.families where id = p_family_id;

  perform set_config('ounira.quiet', 'off', true);
  perform set_config('ounira.series_writing', 'off', true);

  foreach v_person in array v_others loop
    perform private.notify(
      v_person,
      null,
      'family_deleted',
      jsonb_build_object(
        'family_name', v_name,
        'actor_name', private.display_name_of(v_user)
      )
    );
  end loop;
end;
$$;

revoke all on function public.delete_family(uuid, text) from public, anon;
grant execute on function public.delete_family(uuid, text) to authenticated;
