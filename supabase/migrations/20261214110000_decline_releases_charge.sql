-- Saying "I can't go" gives the event back. Decided 2026-12-14.
--
-- Whoever is in charge of an event and says they are not going stops being in charge
-- of it. If that leaves the event with nobody, the adults of the family are asked who
-- can take it, by the rule that already asks them (event_participants_ask_for_carer),
-- and the person who wrote the event is among them. The answer stays on the event, so
-- that everyone can see who said no.
--
-- Being given the event again by somebody else is a new question: the "no" is cleared
-- and the person is asked once more.
--
-- Written as a guard on the table, so that it holds whatever function does the writing.
-- It runs after event_participants_guard, which settles what a child or an elder may
-- do; triggers of the same kind run in the order of their names.
create function private.settle_charge()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.attendance_status = 'not_going'
    and old.attendance_status is distinct from 'not_going' then
    new.is_responsible := false;
  elsif new.is_responsible
    and not old.is_responsible
    and new.attendance_status = 'not_going'
    and new.user_id is distinct from (select auth.uid()) then
    new.attendance_status := 'pending';
    new.responded_at := null;
  end if;
  return new;
end;
$$;

create trigger event_participants_settle_charge
before update on public.event_participants
for each row execute function private.settle_charge();

revoke all on function private.settle_charge() from public;
