-- Medication reminders that do not depend on the connection.
--
-- Until now the reminder of an elder's medicine was only a push sent by the server at
-- the minute it was due: a phone with no connection at that minute was never told.
-- The elder's own phone now also sets the reminders of the coming days on its own
-- clock, from the medicines it can read, and they ring with no connection at all.
--
-- So that the phone does not ring twice, it tells the server which moments it has
-- set, and the server keeps its push for the phones that have not. The server does not
-- trust this further than that: a moment the phone did not name (a medicine added
-- since, a phone that never opened the app) is still pushed, and the news is always
-- written for the bell. What a phone has set says nothing about a medicine: only
-- moments in time, kept on the row of that phone and gone with it.

alter table public.push_tokens
  add column scheduled_intakes timestamptz[] not null default '{}',
  add constraint push_tokens_scheduled_count check (cardinality(scheduled_intakes) <= 64);

comment on column public.push_tokens.scheduled_intakes is
  'The moments this phone will remind its owner of their medication by itself.';

-- A phone belongs to whoever is signed in on it now. What it had set for the person
-- before is theirs, not the next one's.
create or replace function public.register_push_token(p_token text, p_platform text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  insert into public.push_tokens (token, user_id, platform)
  values (p_token, v_user, p_platform)
  on conflict (token) do update
  set
    scheduled_intakes = case
      when public.push_tokens.user_id = excluded.user_id then public.push_tokens.scheduled_intakes
      else '{}'
    end,
    user_id = excluded.user_id,
    platform = excluded.platform,
    updated_at = now();
end;
$$;

-- The phone says which reminders it has set. Only for the phone of whoever asks.
create function public.report_scheduled_intakes(p_token text, p_due timestamptz[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_due timestamptz[];
begin
  if v_user is null then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  select coalesce(array_agg(distinct d order by d), '{}') into v_due
  from unnest(p_due) as d
  where d is not null and d > now() - interval '1 hour';

  if cardinality(v_due) > 64 then
    raise exception 'invalid_reminders';
  end if;

  update public.push_tokens
  set scheduled_intakes = v_due
  where token = p_token and user_id = v_user;
end;
$$;

revoke all on function public.report_scheduled_intakes(text, timestamptz[]) from public, anon;
grant execute on function public.report_scheduled_intakes(text, timestamptz[]) to authenticated;

-- Whether every phone of a person will say this moment by itself. Someone with no
-- phone registered is not covered by any.
create function private.phone_reminds(p_user_id uuid, p_due_at timestamptz)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.push_tokens as pt where pt.user_id = p_user_id)
    and not exists (
      select 1 from public.push_tokens as pt
      where pt.user_id = p_user_id and not (p_due_at = any (pt.scheduled_intakes))
    );
$$;

revoke all on function private.phone_reminds(uuid, timestamptz) from public;

-- Writing news and ringing the phone are now two things: the same function as before,
-- with the push left out when asked.
create function private.notify(
  p_user_id uuid,
  p_family_id uuid,
  p_type text,
  p_data jsonb,
  -- False when the person's phone already says it on its own: the news is still kept.
  p_push boolean
)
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

  if not p_push or not coalesce(v_preferences.push, true) then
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

revoke all on function private.notify(uuid, uuid, text, jsonb, boolean) from public;

create or replace function private.notify(p_user_id uuid, p_family_id uuid, p_type text, p_data jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  select private.notify(p_user_id, p_family_id, p_type, p_data, true);
$$;

create or replace function private.tend_medication()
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
      -- A phone that has this reminder set on its own clock says it at that minute by
      -- itself: the news is kept for the bell, and the phone is not rung twice.
      perform private.notify(
        v_due.user_id, v_due.family_id, 'intake_due', v_facts,
        not private.phone_reminds(v_due.user_id, v_due.due_at)
      );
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
