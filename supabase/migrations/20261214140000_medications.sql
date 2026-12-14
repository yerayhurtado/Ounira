-- Medication of the people a family looks after. Decided 2026-12-14; it takes the
-- place of tasks in the plan.
--
-- The adults of a family write down the medicines a child or an elder of the family
-- takes: what, how much, and at what times. Everything due at the same time is one
-- moment, announced once. An elder's phone tells them, and asks whether they have
-- taken it. A child's medicine is the adults' to give: they are the ones told that it
-- is time, and one of them says whether it was taken. The adults are told when the
-- answer is no, when no answer comes within the hour, and when a medicine has run out.
--
-- A medicine that has run out is something to buy: whoever looks after it is reminded
-- once a day until someone says there is some again. That is the elder for their own
-- medicines, who can say so themselves, and the adults for a child's. The adults always
-- see what an elder has run out of, and hear when there is some again.
--
-- The rules (docs/SECURITY.md, section 9):
--   * A medicine is written, changed and deleted by the adults of the family whose
--     role lets them write (owner, admin, member). Never by a child, never for someone
--     who is not a child or an elder of that family.
--   * It is read by those adults and by the person who takes it, and by nobody else:
--     not another child or elder, not another family.
--   * An elder answers for themselves, and nobody answers for them. For a child, an
--     adult who writes medicines answers; the child does not.
--   * What was taken is kept for two days and then deleted. There is no record of
--     adherence to read back. This is a reminder the family writes for itself, not a
--     prescription and not medical advice.
--   * The sentence on the phone's lock screen names no medicine and no person.
create table public.medications (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  -- Who takes it.
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  -- How much each time, in the family's own words: "1 pill", "5 ml".
  dose text not null,
  -- The times of day it is taken, by the clock of `timezone`.
  times time[] not null,
  -- The days of the week it is taken: 0 is Sunday.
  weekdays smallint[] not null default '{0,1,2,3,4,5,6}',
  timezone text not null default 'UTC',
  -- The last day it is taken, by the clock of `timezone`. Null: until someone removes it.
  ends_on date,
  -- Set when the person, or an adult, says there is none left.
  out_of_stock_at timestamptz,
  -- The last day somebody was reminded to buy it, so that it happens once a day.
  buy_reminded_on date,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint medications_name_length check (char_length(btrim(name)) between 1 and 80),
  constraint medications_dose_length check (char_length(btrim(dose)) between 1 and 80),
  constraint medications_times_count check (cardinality(times) between 1 and 8),
  constraint medications_weekdays_valid check (
    cardinality(weekdays) between 1 and 7
    and weekdays <@ '{0,1,2,3,4,5,6}'::smallint[]
  )
);

comment on table public.medications is
  'A medicine a child or an elder of a family takes, with how much and when. Written by its adults.';

create index medications_family_user_idx on public.medications (family_id, user_id);
create index medications_user_id_idx on public.medications (user_id);

create trigger medications_set_updated_at
before update on public.medications
for each row execute function private.set_updated_at();

-- One moment at which a person takes their medicines: everything of theirs due at that
-- time, asked about once. `items` is what was due, as it was written then.
create table public.medication_intakes (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  due_at timestamptz not null,
  items jsonb not null,
  -- The person's answer. Absent until they give one.
  status text,
  answered_at timestamptz,
  -- When the person was told it was time, and when the adults were told of no answer.
  reminded_at timestamptz,
  escalated_at timestamptz,
  constraint medication_intakes_one_per_time unique (family_id, user_id, due_at),
  constraint medication_intakes_status_valid check (status is null or status in ('taken', 'skipped')),
  constraint medication_intakes_answer_complete check ((status is null) = (answered_at is null)),
  constraint medication_intakes_items_is_array check (jsonb_typeof(items) = 'array')
);

comment on table public.medication_intakes is
  'A time at which a person takes their medicines, and whether they did. Kept for two days.';

create index medication_intakes_due_at_idx on public.medication_intakes (due_at);
create index medication_intakes_user_id_idx on public.medication_intakes (user_id);

-- ---------------------------------------------------------------------------
-- Who may write a family's medicines: its adults, with a role that writes.
-- ---------------------------------------------------------------------------
create function private.may_write_medication(p_family_id uuid)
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
      and fm.role in ('owner', 'admin', 'member')
  );
$$;

revoke all on function private.may_write_medication(uuid) from public;

-- ---------------------------------------------------------------------------
-- The coming day and a half of a person's medicines, laid out as the times they are
-- asked about. What has not been announced yet is drawn again from the medicines as
-- they are now, so a change to a medicine changes what is coming and nothing else.
-- ---------------------------------------------------------------------------
create function private.plan_intakes(p_family_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.medication_intakes as i
  where i.family_id = p_family_id
    and i.user_id = p_user_id
    and i.status is null
    and i.reminded_at is null
    and i.due_at > now();

  insert into public.medication_intakes (family_id, user_id, due_at, items)
  select
    p_family_id,
    p_user_id,
    planned.due_at,
    jsonb_agg(
      jsonb_build_object('id', planned.id, 'name', planned.name, 'dose', planned.dose)
      order by planned.name, planned.id
    )
  from (
    select m.id, m.name, m.dose, ((local.day + taken.at) at time zone m.timezone) as due_at
    from public.medications as m
    cross join generate_series(0, 2) as ahead (days)
    cross join lateral (
      select ((now() at time zone m.timezone)::date + ahead.days) as day
    ) as local
    cross join lateral unnest(m.times) as taken (at)
    where m.family_id = p_family_id
      and m.user_id = p_user_id
      and extract(dow from local.day)::smallint = any (m.weekdays)
      and (m.ends_on is null or local.day <= m.ends_on)
  ) as planned
  where planned.due_at > now() and planned.due_at <= now() + interval '36 hours'
  group by planned.due_at
  on conflict (family_id, user_id, due_at) do nothing;
end;
$$;

revoke all on function private.plan_intakes(uuid, uuid) from public;

create function private.replan_intakes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    perform private.plan_intakes(old.family_id, old.user_id);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    perform private.plan_intakes(new.family_id, new.user_id);
  end if;
  return null;
end;
$$;

revoke all on function private.replan_intakes() from public;

create trigger medications_replan
after insert or delete or update of name, dose, times, weekdays, timezone, ends_on
on public.medications
for each row execute function private.replan_intakes();

-- Someone who leaves the family, or becomes one of its adults, is no longer someone
-- the family keeps medicines for: they go, and what was asked about them too.
create function private.end_departed_medication()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.medications as m
  where m.family_id = old.family_id and m.user_id = old.user_id;
  delete from public.medication_intakes as i
  where i.family_id = old.family_id and i.user_id = old.user_id;
  return null;
end;
$$;

revoke all on function private.end_departed_medication() from public;

create trigger family_members_end_medication
after delete on public.family_members
for each row execute function private.end_departed_medication();

create trigger family_members_end_adult_medication
after update of kind on public.family_members
for each row
when (new.kind = 'adult' and old.kind is distinct from 'adult')
execute function private.end_departed_medication();

-- ---------------------------------------------------------------------------
-- Row Level Security and grants
-- ---------------------------------------------------------------------------
alter table public.medications enable row level security;
alter table public.medication_intakes enable row level security;

revoke all on table public.medications from anon, authenticated;
revoke all on table public.medication_intakes from anon, authenticated;
grant select on table public.medications to authenticated;
grant select on table public.medication_intakes to authenticated;

create policy "The person and the adults of the family can read a medicine"
on public.medications for select
to authenticated
using (user_id = (select auth.uid()) or (select private.is_family_adult(family_id)));

create policy "The person and the adults of the family can read an intake"
on public.medication_intakes for select
to authenticated
using (user_id = (select auth.uid()) or (select private.is_family_adult(family_id)));

-- ---------------------------------------------------------------------------
-- Functions
-- ---------------------------------------------------------------------------

-- Writes a medicine down, or changes one. Who takes it is chosen once.
create function public.save_medication(
  p_id uuid,
  p_family_id uuid,
  p_user_id uuid,
  p_name text,
  p_dose text,
  p_times time[],
  p_weekdays smallint[],
  p_timezone text,
  -- The last day it is taken; null for a medicine with no end.
  p_ends_on date default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_times time[];
  v_weekdays smallint[];
  v_id uuid;
begin
  if not private.may_write_medication(p_family_id) then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  -- To the minute, each time once, in the order of the day.
  select array_agg(distinct date_trunc('minute', t) order by date_trunc('minute', t))
  into v_times
  from unnest(p_times) as t
  where t is not null;

  select array_agg(distinct d order by d) into v_weekdays
  from unnest(p_weekdays) as d
  where d between 0 and 6;

  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 80
    or char_length(btrim(coalesce(p_dose, ''))) not between 1 and 80
    or v_times is null or cardinality(v_times) > 8
    or v_weekdays is null
    -- A medicine is not written down to have ended already.
    or p_ends_on < (now() at time zone private.known_timezone(p_timezone))::date
  then
    raise exception 'invalid_medication';
  end if;

  if p_id is null then
    -- Only for someone the family looks after.
    if not exists (
      select 1 from public.family_members as fm
      where fm.family_id = p_family_id
        and fm.user_id = p_user_id
        and fm.kind in ('child', 'elder')
    ) then
      raise exception 'not_authorized' using errcode = '42501';
    end if;

    insert into public.medications
      (family_id, user_id, name, dose, times, weekdays, timezone, ends_on, created_by)
    values (
      p_family_id, p_user_id, btrim(p_name), btrim(p_dose), v_times, v_weekdays,
      private.known_timezone(p_timezone), p_ends_on, (select auth.uid())
    )
    returning id into v_id;
  else
    update public.medications
    set
      name = btrim(p_name),
      dose = btrim(p_dose),
      times = v_times,
      weekdays = v_weekdays,
      timezone = private.known_timezone(p_timezone),
      ends_on = p_ends_on
    where id = p_id and family_id = p_family_id
    returning id into v_id;

    if v_id is null then
      raise exception 'not_found' using errcode = 'P0002';
    end if;
  end if;

  return v_id;
end;
$$;

create function public.delete_medication(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_family uuid;
begin
  select m.family_id into v_family from public.medications as m where m.id = p_id;
  if v_family is null or not private.may_write_medication(v_family) then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  delete from public.medications where id = p_id;
end;
$$;

-- Says that a medicine has run out, or that there is some again. An elder can say
-- either of their own medicines; so can the adults who write medicines, of anyone's.
-- A child cannot.
create function public.set_medication_stock(p_id uuid, p_out boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_medication public.medications;
begin
  select * into v_medication from public.medications as m where m.id = p_id;

  if v_medication.id is null
    or p_out is null
    or not (
      private.may_write_medication(v_medication.family_id)
      or (
        v_medication.user_id = v_user
        and exists (
          select 1 from public.family_members as fm
          where fm.family_id = v_medication.family_id
            and fm.user_id = v_user
            and fm.kind = 'elder'
        )
      )
    )
  then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  update public.medications
  set
    out_of_stock_at = case when not p_out then null else coalesce(out_of_stock_at, now()) end,
    buy_reminded_on = case when not p_out then null else buy_reminded_on end
  where id = p_id;
end;
$$;

-- The answer to "has it been taken?", from an hour before the time on; it can be
-- changed while the intake is still kept. An elder answers for themselves. For a
-- child, an adult who writes the family's medicines answers.
create function public.answer_intake(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_intake public.medication_intakes;
  v_kind text;
begin
  if p_status is null or p_status not in ('taken', 'skipped') then
    raise exception 'invalid_answer';
  end if;

  select * into v_intake from public.medication_intakes as i where i.id = p_id;
  select fm.kind into v_kind
  from public.family_members as fm
  where fm.family_id = v_intake.family_id and fm.user_id = v_intake.user_id;

  if v_intake.id is null
    or v_intake.due_at > now() + interval '1 hour'
    or not (
      (v_kind = 'elder' and v_intake.user_id = v_user)
      or (v_kind = 'child' and private.may_write_medication(v_intake.family_id))
    )
  then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  update public.medication_intakes
  set status = p_status, answered_at = now()
  where id = p_id;
end;
$$;

revoke all on function public.save_medication(uuid, uuid, uuid, text, text, time[], smallint[], text, date)
  from public, anon;
revoke all on function public.delete_medication(uuid) from public, anon;
revoke all on function public.set_medication_stock(uuid, boolean) from public, anon;
revoke all on function public.answer_intake(uuid, text) from public, anon;

grant execute on function public.save_medication(uuid, uuid, uuid, text, text, time[], smallint[], text, date)
  to authenticated;
grant execute on function public.delete_medication(uuid) to authenticated;
grant execute on function public.set_medication_stock(uuid, boolean) to authenticated;
grant execute on function public.answer_intake(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- News: a kind of its own.
-- ---------------------------------------------------------------------------
alter table public.notification_preferences
  add column medication boolean not null default true;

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
    'member_joined', 'role_changed', 'kind_changed'
  )
);

create or replace function private.notification_category(p_type text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_type in (
      'event_added', 'event_assigned', 'event_needs_carer',
      'event_changed', 'event_cancelled', 'event_reminder'
    ) then 'events'
    when p_type in ('event_response', 'event_charge_taken') then 'responses'
    when p_type in ('location_started', 'location_paused', 'location_resumed') then 'location'
    when p_type in ('check_in_bad', 'check_in_reminder') then 'wellbeing'
    when p_type in (
      'intake_due', 'intake_due_child', 'intake_skipped', 'intake_unconfirmed',
      'medication_ran_out', 'medication_buy', 'medication_restocked'
    ) then 'medication'
    else 'family'
  end;
$$;

create or replace function private.push_topic(p_type text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_type
    when 'event_reminder' then 'reminders'
    when 'event_assigned' then 'assigned'
    when 'event_needs_carer' then 'needs_carer'
    when 'check_in_bad' then 'unwell'
    when 'check_in_reminder' then 'check_in'
    when 'intake_due' then 'medication_due'
    when 'intake_due_child' then 'medication_due_child'
    when 'medication_buy' then 'medication_buy'
    else private.notification_category(p_type)
  end;
$$;

-- It names the kind of news and nothing else: no medicine, and nobody.
create or replace function private.push_text(p_category text, p_locale text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_category
    when 'reminders' then case p_locale
      when 'es' then 'Tienes un evento pronto.'
      when 'ca' then 'Tens un esdeveniment aviat.'
      else 'You have an event coming up.'
    end
    when 'assigned' then case p_locale
      when 'es' then 'Te han puesto a cargo de un evento. Confirma si puedes ir.'
      when 'ca' then 'T''han posat a càrrec d''un esdeveniment. Confirma si hi pots anar.'
      else 'You were put in charge of an event. Confirm whether you can go.'
    end
    when 'needs_carer' then case p_locale
      when 'es' then 'Un evento de tu familia no tiene quien se encargue. ¿Puedes tú?'
      when 'ca' then 'Un esdeveniment de la teva família no té qui se n''encarregui. Pots tu?'
      else 'An event in your family has nobody in charge. Can you take it?'
    end
    when 'medication_due' then case p_locale
      when 'es' then 'Es hora de tu medicación.'
      when 'ca' then 'És l''hora de la teva medicació.'
      else 'It is time for your medication.'
    end
    when 'medication_due_child' then case p_locale
      when 'es' then 'Es hora de la medicación de alguien de quien cuidas.'
      when 'ca' then 'És l''hora de la medicació d''algú de qui tens cura.'
      else 'It is time for the medication of someone you look after.'
    end
    when 'medication_buy' then case p_locale
      when 'es' then 'Falta una medicina por comprar.'
      when 'ca' then 'Falta una medicina per comprar.'
      else 'A medicine needs buying.'
    end
    when 'medication' then case p_locale
      when 'es' then 'Hay novedades sobre la medicación de alguien de quien cuidas.'
      when 'ca' then 'Hi ha novetats sobre la medicació d''algú de qui tens cura.'
      else 'There is news about the medication of someone you look after.'
    end
    when 'unwell' then case p_locale
      when 'es' then 'Alguien de quien cuidas no se encuentra bien.'
      when 'ca' then 'Algú de qui tens cura no es troba bé.'
      else 'Someone you look after is not feeling well.'
    end
    when 'check_in' then case p_locale
      when 'es' then '¿Cómo estás hoy? Cuéntaselo a tu familia.'
      when 'ca' then 'Com estàs avui? Explica-ho a la teva família.'
      else 'How are you today? Let your family know.'
    end
    when 'events' then case p_locale
      when 'es' then 'Hay novedades en un evento en el que participas.'
      when 'ca' then 'Hi ha novetats en un esdeveniment en què participes.'
      else 'There is news about an event you are part of.'
    end
    when 'responses' then case p_locale
      when 'es' then 'Alguien ha respondido a uno de tus eventos.'
      when 'ca' then 'Algú ha respost a un dels teus esdeveniments.'
      else 'Someone answered one of your events.'
    end
    when 'location' then case p_locale
      when 'es' then 'Hay novedades en la ubicación de alguien de quien cuidas.'
      when 'ca' then 'Hi ha novetats en la ubicació d''algú de qui tens cura.'
      else 'There is news about the location of someone you look after.'
    end
    else case p_locale
      when 'es' then 'Hay novedades en tu familia.'
      when 'ca' then 'Hi ha novetats a la teva família.'
      else 'There is news in your family.'
    end
  end;
$$;

-- The same as before, with the new kind of news.
create or replace function private.notify(p_user_id uuid, p_family_id uuid, p_type text, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_category text := private.notification_category(p_type);
  v_preferences public.notification_preferences;
  v_wanted boolean;
  v_id uuid;
  v_locale text;
  v_tokens jsonb;
  v_kind text;
begin
  if p_user_id is null then
    return;
  end if;

  -- News follows what a person is in the family. A child or an elder hears about the
  -- events they are in, and about a change to their own role or kind, which is about
  -- them; an elder, who can write events, also about the answers to them. Where people
  -- are is the adults' concern, and how the elders are is between them and the adults.
  -- A child's medicine is the adults' to give, so its news is theirs.
  select fm.kind into v_kind
  from public.family_members as fm
  where fm.family_id = p_family_id and fm.user_id = p_user_id;

  if (v_kind = 'child' and v_category in ('responses', 'location', 'wellbeing', 'medication'))
    or (v_kind = 'elder' and v_category = 'location') then
    return;
  end if;

  select * into v_preferences
  from public.notification_preferences as np
  where np.user_id = p_user_id;

  v_wanted := case v_category
    when 'events' then coalesce(v_preferences.events, true)
    when 'responses' then coalesce(v_preferences.responses, true)
    when 'location' then coalesce(v_preferences.location, true)
    when 'wellbeing' then coalesce(v_preferences.wellbeing, true)
    when 'medication' then coalesce(v_preferences.medication, true)
    else coalesce(v_preferences.family, true)
  end;
  if not v_wanted then
    return;
  end if;

  delete from public.notifications as n
  where n.user_id = p_user_id and n.created_at < now() - interval '90 days';

  insert into public.notifications (user_id, family_id, type, data)
  values (p_user_id, p_family_id, p_type, coalesce(p_data, '{}'::jsonb))
  returning id into v_id;

  if not coalesce(v_preferences.push, true) then
    return;
  end if;

  begin
    select p.locale into v_locale from public.profiles as p where p.id = p_user_id;

    select jsonb_agg(
      jsonb_build_object(
        'to', pt.token,
        'title', 'Ounira',
        'body', private.push_text(private.push_topic(p_type), v_locale),
        'sound', 'default',
        'channelId', 'default',
        'data', jsonb_build_object('notification_id', v_id, 'type', p_type)
      )
    )
    into v_tokens
    from public.push_tokens as pt
    where pt.user_id = p_user_id;

    if v_tokens is not null then
      perform net.http_post(
        url := 'https://exp.host/--/api/v2/push/send',
        body := v_tokens,
        headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb
      );
    end if;
  exception when others then
    null;
  end;
end;
$$;

-- Tells every adult of a family, except whoever did it, something about a person.
create function private.notify_adults(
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
begin
  for v_adult in
    select fm.user_id
    from public.family_members as fm
    where fm.family_id = p_family_id
      and fm.kind = 'adult'
      and fm.user_id <> p_about
      and fm.user_id is distinct from v_actor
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

revoke all on function private.notify_adults(uuid, uuid, text, jsonb) from public;

-- The adults hear when the answer is that it was not taken: from the elder, or from
-- the adult who answered for a child, in which case the others are told who said so.
-- Once it is taken, what the adults were told about it and have not read is taken back.
create function private.notify_intake_answer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
begin
  if new.status = 'skipped' and old.status is distinct from 'skipped' then
    perform private.notify_adults(
      new.family_id,
      new.user_id,
      'intake_skipped',
      jsonb_build_object('intake_id', new.id, 'starts_at', new.due_at)
      || case
        when v_actor is distinct from new.user_id
          then jsonb_build_object('actor_name', private.display_name_of(v_actor))
        else '{}'::jsonb
      end
    );
  elsif new.status = 'taken' and old.status is distinct from 'taken' then
    delete from public.notifications as n
    where n.family_id = new.family_id
      and n.type in ('intake_due_child', 'intake_skipped', 'intake_unconfirmed')
      and n.read_at is null
      and n.data ->> 'intake_id' = new.id::text;
  end if;
  return new;
end;
$$;

revoke all on function private.notify_intake_answer() from public;

create trigger medication_intakes_notify
after update of status on public.medication_intakes
for each row execute function private.notify_intake_answer();

-- The adults hear when a medicine runs out, and when there is some again. Once there
-- is, what was said about it running out is taken back from whoever has not read it,
-- and so is the reminder to buy when nothing else of that person's is missing.
create function private.notify_medication_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.out_of_stock_at is not null and old.out_of_stock_at is null then
    perform private.notify_adults(
      new.family_id,
      new.user_id,
      'medication_ran_out',
      jsonb_build_object('medication_id', new.id, 'title', new.name)
    );
  elsif new.out_of_stock_at is null and old.out_of_stock_at is not null then
    delete from public.notifications as n
    where n.family_id = new.family_id
      and n.type = 'medication_ran_out'
      and n.read_at is null
      and n.data ->> 'medication_id' = new.id::text;

    if not exists (
      select 1 from public.medications as m
      where m.family_id = new.family_id
        and m.user_id = new.user_id
        and m.out_of_stock_at is not null
    ) then
      delete from public.notifications as n
      where n.family_id = new.family_id
        and n.type = 'medication_buy'
        and n.read_at is null
        and n.data ->> 'about' = new.user_id::text;
    end if;

    perform private.notify_adults(
      new.family_id,
      new.user_id,
      'medication_restocked',
      jsonb_build_object('medication_id', new.id, 'title', new.name)
    );
  end if;
  return new;
end;
$$;

revoke all on function private.notify_medication_stock() from public;

create trigger medications_notify_stock
after update of out_of_stock_at on public.medications
for each row execute function private.notify_medication_stock();

-- ---------------------------------------------------------------------------
-- Every minute: an elder with medicines due now is told, and for a child the adults
-- are; the adults are told of an intake nobody answered within the hour; whoever looks
-- after a medicine that has run out is reminded to buy it, once a morning; what is
-- older than two days is deleted, and so is a medicine two days after its last day.
-- ---------------------------------------------------------------------------
create function private.tend_medication()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_due record;
  v_facts jsonb;
  v_sent integer := 0;
begin
  -- Not for a time long past: after an outage, an old reminder would only confuse.
  for v_due in
    update public.medication_intakes as i
    set reminded_at = now()
    where i.status is null
      and i.reminded_at is null
      and i.due_at <= now()
      and i.due_at > now() - interval '30 minutes'
    returning i.id, i.family_id, i.user_id, i.due_at, i.items
  loop
    v_facts := jsonb_build_object(
        'intake_id', v_due.id,
        'starts_at', v_due.due_at,
        'count', jsonb_array_length(v_due.items)
      )
      || case
        when jsonb_array_length(v_due.items) = 1
          then jsonb_build_object('title', v_due.items -> 0 ->> 'name')
        else '{}'::jsonb
      end;

    if exists (
      select 1 from public.family_members as fm
      where fm.family_id = v_due.family_id and fm.user_id = v_due.user_id and fm.kind = 'child'
    ) then
      perform private.notify_adults(v_due.family_id, v_due.user_id, 'intake_due_child', v_facts);
    else
      perform private.notify(v_due.user_id, v_due.family_id, 'intake_due', v_facts);
    end if;
    v_sent := v_sent + 1;
  end loop;

  for v_due in
    update public.medication_intakes as i
    set escalated_at = now()
    where i.status is null
      and i.reminded_at is not null
      and i.escalated_at is null
      and i.due_at <= now() - interval '1 hour'
    returning i.id, i.family_id, i.user_id, i.due_at
  loop
    perform private.notify_adults(
      v_due.family_id,
      v_due.user_id,
      'intake_unconfirmed',
      jsonb_build_object('intake_id', v_due.id, 'starts_at', v_due.due_at)
    );
  end loop;

  -- Something to buy: once a day, between ten and noon by the clock the medicine was
  -- written in, and not within the hour of it being said. One reminder per person,
  -- whatever the number of medicines.
  for v_due in
    with reminded as (
      update public.medications as m
      set buy_reminded_on = (now() at time zone m.timezone)::date
      where m.out_of_stock_at is not null
        and m.out_of_stock_at <= now() - interval '1 hour'
        and (m.ends_on is null or m.ends_on >= (now() at time zone m.timezone)::date)
        and (now() at time zone m.timezone)::time >= time '10:00'
        and (now() at time zone m.timezone)::time < time '12:00'
        and m.buy_reminded_on is distinct from (now() at time zone m.timezone)::date
      returning m.family_id, m.user_id, m.name
    )
    select r.family_id, r.user_id, count(*)::integer as missing, min(r.name) as name
    from reminded as r
    group by r.family_id, r.user_id
  loop
    v_facts := jsonb_build_object('about', v_due.user_id, 'count', v_due.missing)
      || case
        when v_due.missing = 1 then jsonb_build_object('title', v_due.name)
        else '{}'::jsonb
      end;

    if exists (
      select 1 from public.family_members as fm
      where fm.family_id = v_due.family_id and fm.user_id = v_due.user_id and fm.kind = 'child'
    ) then
      perform private.notify_adults(v_due.family_id, v_due.user_id, 'medication_buy', v_facts);
    else
      perform private.notify(v_due.user_id, v_due.family_id, 'medication_buy', v_facts);
    end if;
  end loop;

  delete from public.medication_intakes as i
  where i.due_at < now() - interval '48 hours';

  -- A medicine whose last day passed two days ago has nothing left to say.
  delete from public.medications as m
  where m.ends_on < (now() at time zone m.timezone)::date - 2;

  return v_sent;
end;
$$;

revoke all on function private.tend_medication() from public;

-- Every quarter of an hour: the coming day and a half is laid out for everyone.
create function private.plan_all_intakes()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_person record;
begin
  for v_person in
    select distinct m.family_id, m.user_id from public.medications as m
  loop
    perform private.plan_intakes(v_person.family_id, v_person.user_id);
  end loop;
end;
$$;

revoke all on function private.plan_all_intakes() from public;

select cron.schedule(
  'ounira-medication',
  '* * * * *',
  $cron$select private.tend_medication()$cron$
);

select cron.schedule(
  'ounira-medication-plan',
  '*/15 * * * *',
  $cron$select private.plan_all_intakes()$cron$
);
