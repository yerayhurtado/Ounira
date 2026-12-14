-- Asking an adult to look after an event. Decided 2026-12-14.
--
-- An event has two sides: whose it is (a child or an elder of the family) and which
-- adults look after it. When it is written, one of two things happens to the second,
-- and each is its own piece of news:
--
--   * Somebody puts another adult in charge. That adult is told the event was given
--     to them and is asked whether they can go ('event_assigned'). Their answer
--     reaches the person who wrote the event, as any answer does.
--   * The event is left with nobody in charge. Every adult of the family who could
--     take it is told that it is waiting for someone ('event_needs_carer'), and any
--     of them takes it with take_event_charge.
--
-- Like the rest of the news, both are written by triggers on the tables, so that they
-- hold whatever function does the writing.

alter table public.notifications drop constraint notifications_type_valid;
alter table public.notifications add constraint notifications_type_valid check (
  type in (
    'event_added', 'event_assigned', 'event_needs_carer',
    'event_changed', 'event_cancelled', 'event_reminder',
    'event_response', 'event_charge_taken',
    'location_started', 'location_paused', 'location_resumed',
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
    else 'family'
  end;
$$;

-- What the phone shows for a piece of news. Most kinds share the sentence of their
-- category; the ones that ask something of the person have their own.
create function private.push_topic(p_type text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_type
    when 'event_reminder' then 'reminders'
    when 'event_assigned' then 'assigned'
    when 'event_needs_carer' then 'needs_carer'
    else private.notification_category(p_type)
  end;
$$;

revoke all on function private.push_topic(text) from public;

-- It names the kind of news and nothing else.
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

-- The same as before, except for the sentence the phone shows, which now comes from
-- private.push_topic.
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
  -- are is the adults' concern.
  select fm.kind into v_kind
  from public.family_members as fm
  where fm.family_id = p_family_id and fm.user_id = p_user_id;

  if (v_kind = 'child' and v_category in ('responses', 'location'))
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

-- ---------------------------------------------------------------------------
-- Being put in an event, or in charge of it, by somebody else; and what a person
-- does about their own place in it.
-- ---------------------------------------------------------------------------
create or replace function private.notify_event_participation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_event public.events;
  v_kind text;
  v_now_in_charge boolean := new.is_responsible and (tg_op = 'INSERT' or not old.is_responsible);
begin
  select * into v_event from public.events as e where e.id = new.event_id;
  if v_event.id is null then
    return new;
  end if;

  -- The event has someone: whoever was asked to take it and has not looked yet no
  -- longer needs to.
  if v_now_in_charge then
    delete from public.notifications as n
    where n.type = 'event_needs_carer'
      and n.read_at is null
      and n.data ->> 'event_id' = v_event.id::text;
  end if;

  if new.user_id is distinct from v_actor then
    if v_now_in_charge then
      select fm.kind into v_kind
      from public.family_members as fm
      where fm.family_id = v_event.family_id and fm.user_id = new.user_id;
    end if;

    -- An adult given an event is asked whether they can go. Anyone else is told they
    -- are in it, once, when they are put in.
    if v_kind = 'adult' then
      perform private.notify(
        new.user_id, v_event.family_id, 'event_assigned', private.event_facts(v_event)
      );
    elsif tg_op = 'INSERT' then
      perform private.notify(
        new.user_id, v_event.family_id, 'event_added', private.event_facts(v_event)
      );
    end if;
    return new;
  end if;

  -- From here on: what a person did about their own place in the event.
  if v_event.created_by is null or v_event.created_by = v_actor then
    return new;
  end if;

  if v_now_in_charge then
    perform private.notify(
      v_event.created_by, v_event.family_id, 'event_charge_taken', private.event_facts(v_event)
    );
  elsif tg_op = 'UPDATE'
    and new.attendance_status is distinct from old.attendance_status
    and new.attendance_status <> 'pending'
  then
    perform private.notify(
      v_event.created_by,
      v_event.family_id,
      'event_response',
      private.event_facts(v_event) || jsonb_build_object('status', new.attendance_status)
    );
  end if;
  return new;
end;
$$;

-- An event moves in time or place. Someone given the event in the same change has
-- been told that already, like someone just added.
create or replace function private.notify_event_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_event public.events;
  v_person uuid;
begin
  select * into v_event from public.events as e where e.id = new.id;
  if v_event.id is null then
    return null;
  end if;

  for v_person in
    select ep.user_id
    from public.event_participants as ep
    where ep.event_id = v_event.id
      and ep.user_id is distinct from v_actor
      and not exists (
        select 1 from public.notifications as n
        where n.user_id = ep.user_id
          and n.type in ('event_added', 'event_assigned', 'event_changed')
          and n.data ->> 'event_id' = v_event.id::text
          and n.created_at = now()
      )
  loop
    perform private.notify(
      v_person, v_event.family_id, 'event_changed', private.event_facts(v_event)
    );
  end loop;
  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- An event with nobody in charge asks the adults of the family for someone.
--
-- It is looked at when the change ends, once who is in the event is settled: when an
-- event is written, and when someone who was in charge stops being so or leaves it.
-- It asks the adults who may take the event, which is the roles that may change one,
-- and never the person who made the change. An event that is over asks for nobody.
-- ---------------------------------------------------------------------------
create function private.ask_adults_to_take(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_event public.events;
  v_person uuid;
begin
  select * into v_event from public.events as e where e.id = p_event_id;

  if v_event.id is null
    or v_event.ends_at <= now()
    or exists (
      select 1 from public.event_participants as ep
      where ep.event_id = p_event_id and ep.is_responsible
    )
  then
    return;
  end if;

  for v_person in
    select fm.user_id
    from public.family_members as fm
    where fm.family_id = v_event.family_id
      and fm.kind = 'adult'
      and fm.role in ('owner', 'admin', 'member')
      and fm.user_id is distinct from v_actor
      -- Several people leaving the event in one change is one question, not several.
      and not exists (
        select 1 from public.notifications as n
        where n.user_id = fm.user_id
          and n.type = 'event_needs_carer'
          and n.data ->> 'event_id' = v_event.id::text
          and n.created_at = now()
      )
  loop
    perform private.notify(
      v_person, v_event.family_id, 'event_needs_carer', private.event_facts(v_event)
    );
  end loop;
end;
$$;

create function private.ask_for_carer_of_new_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.ask_adults_to_take(new.id);
  return null;
end;
$$;

create function private.ask_for_carer_of_left_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.ask_adults_to_take(old.event_id);
  return null;
end;
$$;

create constraint trigger events_ask_for_carer
after insert on public.events
deferrable initially deferred
for each row execute function private.ask_for_carer_of_new_event();

create constraint trigger event_participants_ask_for_carer
after update or delete on public.event_participants
deferrable initially deferred
for each row
when (old.is_responsible)
execute function private.ask_for_carer_of_left_event();

revoke all on function private.ask_adults_to_take(uuid) from public;
revoke all on function private.ask_for_carer_of_new_event() from public;
revoke all on function private.ask_for_carer_of_left_event() from public;
