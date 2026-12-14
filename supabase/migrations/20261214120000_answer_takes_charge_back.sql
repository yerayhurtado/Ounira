-- An adult who says they are going is in charge. Decided 2026-12-14.
--
-- The other half of "saying no gives the event back": an adult in an event who
-- answers that they are going, or that they may, and is not in charge of it, is put
-- in charge by that answer. So someone who said no and finds they can go after all
-- only has to say so, and an event never shows an adult as going while nobody looks
-- after it. The person who wrote the event hears that they took it, and the adults
-- who were being asked and had not looked yet are no longer asked, by the rules that
-- already follow whoever becomes responsible.
--
-- It holds for the roles that may take an event (the same as take_event_charge). A
-- read-only member answers for themselves and nothing else; someone else can give
-- them the event.
create or replace function private.settle_charge()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
begin
  if new.attendance_status = 'not_going'
    and old.attendance_status is distinct from 'not_going' then
    new.is_responsible := false;
  elsif new.is_responsible
    and not old.is_responsible
    and new.attendance_status = 'not_going'
    and new.user_id is distinct from v_actor then
    new.attendance_status := 'pending';
    new.responded_at := null;
  elsif not new.is_responsible
    and new.user_id = v_actor
    and new.attendance_status in ('going', 'maybe')
    and new.attendance_status is distinct from old.attendance_status
    and exists (
      select 1
      from public.events as e
      join public.family_members as fm on fm.family_id = e.family_id
      where e.id = new.event_id
        and fm.user_id = new.user_id
        and fm.kind = 'adult'
        and fm.role in ('owner', 'admin', 'member')
    ) then
    new.is_responsible := true;
  end if;
  return new;
end;
$$;
