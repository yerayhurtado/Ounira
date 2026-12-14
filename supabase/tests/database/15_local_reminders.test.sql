-- Reminders set on the phone itself: the phone says which moments it has set, and the
-- server keeps its push for the phones that have not.
--
--   Family A: alice (owner): adult    gran (member): elder
begin;
select plan(11);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'alice.rem@example.com', '{"display_name": "Alice"}'),
  ('00000000-0000-0000-0000-0000000000d1', 'gran.rem@example.com', '{"display_name": "Gran"}');

create function pg_temp.as_user(p_id text)
returns void language plpgsql as $$
begin
  perform set_config(
    'request.jwt.claims', format('{"sub": "%s", "role": "authenticated"}', p_id), true
  );
end;
$$;

set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select set_config('test.family', public.create_family('Family A')::text, true);
reset role;
insert into public.family_members (family_id, user_id, role, kind) values
  (current_setting('test.family')::uuid, '00000000-0000-0000-0000-0000000000d1', 'member', 'elder');
-- Whatever a local database already holds is set aside until the rollback.
delete from public.notifications;
delete from public.medication_intakes;
delete from public.medications;
delete from public.push_tokens;

select set_config('test.due', (date_trunc('minute', now()) - interval '1 minute')::text, true);

-- Two phones, both gran's.
set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select public.register_push_token('ExponentPushToken[granphoneaaaaaaa]', 'ios');
select public.register_push_token('ExponentPushToken[granphonebbbbbbb]', 'android');
reset role;
select is(
  private.phone_reminds('00000000-0000-0000-0000-0000000000d1', current_setting('test.due')::timestamptz),
  false, 'a phone that has set nothing is rung by the server'
);
select is(
  private.phone_reminds('00000000-0000-0000-0000-0000000000a1', current_setting('test.due')::timestamptz),
  false, 'and someone with no phone registered is covered by none'
);

set local role authenticated;
select lives_ok(
  $$ select public.report_scheduled_intakes(
       'ExponentPushToken[granphoneaaaaaaa]',
       array[current_setting('test.due')::timestamptz, now() + interval '1 day',
             now() - interval '2 days']) $$,
  'a phone says which reminders it has set'
);
reset role;
select is(
  (select cardinality(scheduled_intakes) from public.push_tokens
   where token = 'ExponentPushToken[granphoneaaaaaaa]'),
  2, 'what is long past is not kept'
);
select is(
  private.phone_reminds('00000000-0000-0000-0000-0000000000d1', current_setting('test.due')::timestamptz),
  false, 'one phone that has it set does not speak for the other'
);

set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.report_scheduled_intakes(
  'ExponentPushToken[granphonebbbbbbb]', array[current_setting('test.due')::timestamptz]);
reset role;
select is(
  (select cardinality(scheduled_intakes) from public.push_tokens
   where token = 'ExponentPushToken[granphonebbbbbbb]'),
  0, 'nobody says it for a phone that is not theirs'
);

set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select public.report_scheduled_intakes(
  'ExponentPushToken[granphonebbbbbbb]', array[current_setting('test.due')::timestamptz]);
select throws_ok(
  $$ select public.report_scheduled_intakes(
       'ExponentPushToken[granphonebbbbbbb]',
       (select array_agg(now() + (n || ' minutes')::interval) from generate_series(1, 65) as n)) $$,
  'P0001', 'invalid_reminders', 'a phone cannot set more than it can hold'
);
reset role;
select is(
  private.phone_reminds('00000000-0000-0000-0000-0000000000d1', current_setting('test.due')::timestamptz),
  true, 'once every phone has it set, the server leaves the ringing to them'
);
select is(
  private.phone_reminds('00000000-0000-0000-0000-0000000000d1', now() + interval '3 hours'),
  false, 'but only for the moments they named'
);

-- The news is written for the bell either way.
insert into public.medications (family_id, user_id, name, dose, times)
values (current_setting('test.family')::uuid, '00000000-0000-0000-0000-0000000000d1',
        'Sintrom', '1 pill', array['09:00'::time]);
delete from public.medication_intakes;
insert into public.medication_intakes (family_id, user_id, due_at, items)
values (current_setting('test.family')::uuid, '00000000-0000-0000-0000-0000000000d1',
        current_setting('test.due')::timestamptz,
        '[{"id": "x", "name": "Sintrom", "dose": "1 pill"}]');
select private.tend_medication();
select is(
  (select count(*) from public.notifications
   where user_id = '00000000-0000-0000-0000-0000000000d1' and type = 'intake_due'),
  1::bigint, 'the reminder is still kept as news when the phone rings by itself'
);

-- Someone else signs in on the phone: what it had set was the other person's.
set local role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.register_push_token('ExponentPushToken[granphoneaaaaaaa]', 'ios');
reset role;
select is(
  (select cardinality(scheduled_intakes) from public.push_tokens
   where token = 'ExponentPushToken[granphoneaaaaaaa]'),
  0, 'a phone that changes hands forgets what it had set'
);

select * from finish();
rollback;
