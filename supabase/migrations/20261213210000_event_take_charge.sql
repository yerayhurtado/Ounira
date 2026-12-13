-- Taking charge of an event in one step.
--
-- An event nobody is responsible for is the thing a family most needs to notice, and
-- the fix should be one tap: "I'll take it". Without this, the only way was to open
-- the event and rewrite its whole list of people through update_event.
--
-- The caller becomes a participant if they were not one, is marked as responsible,
-- and is recorded as going: whoever takes charge of something is going to it. Nobody
-- else's participation or answer changes, and nobody can be put in charge by another
-- person through this function.
--
-- The same roles that may edit events may take charge of one. A read-only member
-- cannot: being responsible is a change to the event, not an answer to it.
create function public.take_event_charge(p_event_id uuid)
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

  -- An event that does not exist and one the caller may not touch look the same.
  if v_family is not null then
    select fm.role into v_role
    from public.family_members as fm
    where fm.family_id = v_family and fm.user_id = v_user
    for share;
  end if;

  if v_role is null or v_role not in ('owner', 'admin', 'member') then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  insert into public.event_participants as ep
    (event_id, user_id, is_responsible, attendance_status, responded_at)
  values (p_event_id, v_user, true, 'going', now())
  on conflict (event_id, user_id) do update
  set is_responsible = true, attendance_status = 'going', responded_at = now();
end;
$$;

revoke all on function public.take_event_charge(uuid) from public, anon;
grant execute on function public.take_event_charge(uuid) to authenticated;
