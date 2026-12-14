# Ounira — Database Design

## 1. Principles

- PostgreSQL is the source of truth.
- Supabase Auth manages identity.
- Every family-scoped record must be authorized through family membership and RLS.
- A user can belong to multiple families.
- Use UUID primary keys.
- Use `timestamptz` for instants.
- Store timestamps in UTC; display in the user's locale/timezone.
- Use foreign keys, constraints and indexes to enforce integrity.
- Do not store location history by default.

This document defines a proposed initial schema. Inspect existing migrations before implementing; do not duplicate or destructively replace existing structures.

## 2. Core tables

### `profiles`
- `id uuid primary key references auth.users(id) on delete cascade`
- `display_name text not null`
- `avatar_path text null check (avatar_path is null or it is a .jpg in the profile's own folder)`
- `locale text not null default 'en'`
- `timezone text null`
- `created_at timestamptz not null default now()`
- `updated_at timestamptz not null default now()`

A profile is user-owned. Users may update their own profile only.

`avatar_path` is the place of the person's photo inside the private storage bucket
`avatars` (`<user id>/<file>.jpg`), never an address on the internet. The bucket takes
JPEG files of at most 512 KB. Policies on `storage.objects` let a person add and delete
files in their own folder only, and let a file be read by its owner and by people who
share a family with them (`private.shares_family_with`). The app shows a photo through
a signed address that works for an hour. See `docs/SECURITY.md`, section 8.

### `families`
- `id uuid primary key default gen_random_uuid()`
- `name text not null`
- `avatar_url text null`
- `created_by uuid not null references profiles(id)`
- `cares_for text[] not null default '{}'`: any of `children`, `elders`, `shared_custody`
- `created_at timestamptz not null default now()`
- `updated_at timestamptz not null default now()`

`cares_for` is what the family says it looks after (`20261214160000_family_care_and_custody.sql`).
`create_family(p_name, p_cares_for)` sets it; afterwards it is updated like the name, by
whoever manages the family. `shared_custody` is what makes `custody_schedules` count.

A family is deleted only through `delete_family(p_family_id, p_name)`
(`20261214180000_delete_family.sql`): the caller must be its owner and `p_name` must be
its name (capitals and outer spaces aside), or it raises `not_authorized` or
`family_name_mismatch`. It removes what the family holds quietly (no news per event,
nothing redrawn), then the family row, which takes memberships, invitations, the
family's news and its log by cascade; then it tells everyone who was in it
(`family_deleted`, with `family_name` and `actor_name`, and no `family_id`, since there
is none).

### `custody_schedules`
- `family_id uuid primary key references families(id) on delete cascade`
- `starts_on date not null`: the first day of the cycle
- `weeks smallint not null` (1, 2 or 4)
- `days uuid[] not null`: who has the children on each day of the cycle, `weeks * 7` long; null is nobody
- `timezone text not null`: the clock that decides which day it is
- `updated_by uuid null references profiles(id) on delete set null`
- `updated_at timestamptz not null`

One pattern per family. Readable by the adults of the family; written only by
`save_custody`, which any adult whose role writes may call, and which tells the other
adults (`custody_changed`). `private.custodian(family, instant)` answers who has the
children at a moment: null when the family does not share custody, has written nothing,
has nobody down for that day, or the person named is no longer one of its adults. An
adult who leaves or changes kind has their days emptied. `private.notify_adults` uses it
to send a child's medication news only to that adult.

### `family_members`
- `id uuid primary key default gen_random_uuid()`
- `family_id uuid not null references families(id) on delete cascade`
- `user_id uuid not null references profiles(id) on delete cascade`
- `role text not null check (role in ('owner','admin','member','viewer'))`
- `kind text not null default 'adult' check (kind in ('adult','child','elder'))`
- `joined_at timestamptz not null default now()`
- `unique (family_id, user_id)`
- `check (kind = 'adult' or role in ('member','viewer'))`

A user may have multiple rows, one for each family. A partial unique index allows
exactly one `owner` row per family. Clients cannot insert, update or delete rows:
membership changes go through `create_family`, `update_member_role`,
`remove_family_member`, `leave_family` and `accept_invitation`, each of which checks
the caller's role. Owner transfer is not built; until it is, the owner cannot leave.

`kind` says whether the family looks after the person (`child`, `elder`) or the person
is one of its adults. It is changed only through `set_member_kind`, by the owner or an
admin, never by the person themselves. See `docs/SECURITY.md`, section 4.

### `invitations`
- `id uuid primary key default gen_random_uuid()`
- `family_id uuid not null references families(id) on delete cascade`
- `created_by uuid not null references profiles(id) on delete cascade`
- `token_hash text not null unique`
- `role text not null check (role in ('admin','member','viewer'))`
- `status text not null default 'pending' check (status in ('pending','accepted','revoked'))`
- `expires_at timestamptz not null`
- `accepted_by uuid null references profiles(id) on delete set null`
- `accepted_at timestamptz null`
- `revoked_at timestamptz null`
- `created_at timestamptz not null default now()`

As implemented: invitations are shared codes, not emails, so there is no `email`
column. "Expired" is not a stored status: a pending invitation past `expires_at` is
simply no longer accepted. `token_hash` holds a SHA-256 hash and is excluded from the
columns clients may select. Rows are written only by `create_invitation`,
`revoke_invitation` and `accept_invitation`.

### `family_audit_log`
- `id uuid primary key default gen_random_uuid()`
- `family_id uuid not null references families(id) on delete cascade`
- `actor_id uuid null references profiles(id) on delete set null`
- `action text not null`
- `target_user_id uuid null references profiles(id) on delete set null`
- `details jsonb not null default '{}'`
- `created_at timestamptz not null default now()`

Records family creation, role changes, removals, departures and invitation events.
Written only by the database functions. Not readable by clients until it is decided
who may review it.

### `private.invitation_attempts`
Failed attempts to use an invitation code (`user_id`, `attempted_at`), kept for a
day and used to throttle guessing. Lives in the `private` schema, which the API does
not expose.

### `events`
- `id uuid primary key default gen_random_uuid()`
- `family_id uuid not null references families(id) on delete cascade`
- `created_by uuid null references profiles(id) on delete set null`
- `title text not null`
- `description text null`
- `starts_at timestamptz not null`
- `ends_at timestamptz not null`
- `all_day boolean not null default false`
- `timezone text null`
- `location_label text null`
- `created_at timestamptz not null default now()`
- `updated_at timestamptz not null default now()`

As implemented (`20261213200000_events.sql`):
- `ends_at` is required and must be later than `starts_at`; an event lasts at most 366 days.
- An all-day event is a calendar date, not an instant. It is stored from 00:00 UTC of its first day to 00:00 UTC of the day after its last, a constraint enforces that, and the app reads those values as plain dates so the event is the same day in every timezone.
- `timezone` is the IANA zone of the device that set the times. Display always uses the reader's own zone.
- `created_by` becomes null if that account is deleted: the event belongs to the family.
- There is no `category` column yet. Categories and colors are added when that feature is built.
- Rows are written only by `create_event`, `update_event` and `delete_event`, and, for the times of a repeating event, by the functions of `event_series`.
- `series_id`, `series_day` and `series_detached` tie an event to the repeating event it is one time of (`20261214170000_event_series.sql`). Changing its title, time or place on its own sets `series_detached`, and redrawing the series then leaves it alone.

### `event_series`
- `id uuid primary key`, `family_id`, `created_by`
- `title`, `description`, `location_label`, `all_day`
- `start_time time`, `duration_minutes integer` (1 to 1440), `timezone text`
- `every_weeks smallint` (1 or 2), `weekdays smallint[]` (0 is Sunday)
- `starts_on date`, `ends_on date null`
- `participant_ids uuid[]`: whose it is (children and elders)
- `responsible_ids uuid[]`, `charge text` (`chosen`, or `custody`: whoever has the children that day)
- `generated_until date null`

An event that repeats. Its times are rows of `events`, laid out 56 days ahead by
`private.lay_out_series` and kept at that distance by `private.extend_all_series`
(pg_cron, daily). So every rule of an event holds for each of them. Readable by the adults
of the family and by whoever wrote it; a child or an elder sees the times they are in, not
the series. Written by `save_event_series` and `delete_event_series`: an adult whose role
writes, or an elder for the ones they wrote. Saving a change removes the times still to
come that nobody changed on their own and lays them out again; past ones stay. A time
removed on its own is remembered in `private.event_series_skips` so it does not come back.
While a series is written, its occurrences write no news: its people are told once
(`series_added`, `series_changed`, `series_cancelled`). When custody changes, the times of
a `custody` series on the days that changed are given to the new adult.

### `event_participants`
- `id uuid primary key default gen_random_uuid()`
- `event_id uuid not null references events(id) on delete cascade`
- `user_id uuid not null references profiles(id) on delete cascade`
- `attendance_status text not null default 'pending' check (attendance_status in ('pending','going','not_going','maybe'))`
- `is_responsible boolean not null default false`
- `responded_at timestamptz null`
- `unique (event_id, user_id)`

As implemented: a participant is always a member of the event's family. The event
functions check it when they write, and a trigger on `family_members` removes a
person's participations in a family's events when they leave or are removed.
Someone named as responsible is a participant too. Changing the time of an event
sets every answer back to `pending`. Rows are written only by the event functions
and by `respond_to_event`, which changes the caller's own answer and nothing else.

A child or an elder is not asked: a guard (`private.guard_participation`) writes their
row as `going` and keeps it so, refuses their own "no" or "maybe", and refuses a child
putting themselves in charge (an elder may, in the events they wrote).

### `medications`
- `id uuid primary key default gen_random_uuid()`
- `family_id uuid not null references families(id) on delete cascade`
- `user_id uuid not null references profiles(id) on delete cascade`: who takes it
- `name text not null` (1 to 80 characters)
- `dose text not null` (1 to 80 characters): how much each time, in the family's words
- `times time[] not null` (1 to 8): times of day, by the clock of `timezone`
- `weekdays smallint[] not null default '{0,1,2,3,4,5,6}'`: 0 is Sunday
- `timezone text not null default 'UTC'`: the clock of whoever wrote it
- `ends_on date null`: the last day it is taken, by that clock; null when it has no end
- `out_of_stock_at timestamptz null`
- `buy_reminded_on date null`: the last day somebody was reminded to buy it
- `created_by uuid null references profiles(id) on delete set null`
- `created_at`, `updated_at timestamptz not null default now()`

A medicine a child or an elder of a family takes. Decided on 2026-12-14, in place of the
`tasks` tables that were planned and never built. Clients can only read, and only the
person and the adults of the family. Rows are written by `save_medication` and
`delete_medication` (an adult of the family with a role that writes) and
`set_medication_stock` (an elder of their own, those adults of anyone's: that it has run
out, and that there is some again). Running out writes `medication_ran_out` for the
adults; having some again writes `medication_restocked` for them and withdraws what was
unread about it.

### `medication_intakes`
- `id uuid primary key default gen_random_uuid()`
- `family_id uuid not null references families(id) on delete cascade`
- `user_id uuid not null references profiles(id) on delete cascade`
- `due_at timestamptz not null`
- `items jsonb not null`: what was due then, `[{id, name, dose}]`, as written at the time
- `status text null`: `taken` or `skipped`
- `answered_at`, `reminded_at`, `escalated_at timestamptz null`
- `unique (family_id, user_id, due_at)`

One moment at which a person takes their medicines: everything of theirs due at that
time is one row, announced once and answered once. `private.plan_intakes` lays out the
coming 36 hours of a person from their medicines; it runs when a medicine changes and
every fifteen minutes (`pg_cron`, job `ounira-medication-plan`), and only redraws what
has not been announced yet. `private.tend_medication()` runs every minute (job
`ounira-medication`): it announces what is due (`intake_due` to an elder,
`intake_due_child` to the adults for a child), tells the adults of an intake nobody
answered within the hour (`intake_unconfirmed`), reminds whoever looks after a medicine
that has run out to buy it (`medication_buy`: the elder for their own, the adults for a
child's; once a day, between ten and noon by the medicine's clock, one per person), deletes a medicine two days after its last day, and
deletes intakes older than 48
hours. `answer_intake` records the answer: the elder's own, or for a child that of an
adult who writes medicines; "skipped" writes `intake_skipped` for the adults. Clients can
only read, like `medications`. Both tables are emptied for a person who leaves the
family or becomes an adult. See `docs/SECURITY.md`, section 9.

### `location_shares`
- `id uuid primary key default gen_random_uuid()`
- `family_id uuid not null references families(id) on delete cascade`
- `user_id uuid not null references profiles(id) on delete cascade`
- `started_at timestamptz not null default now()`
- `paused_at timestamptz null`
- `latitude double precision null`
- `longitude double precision null`
- `accuracy_meters double precision null`
- `recorded_at timestamptz null`
- `unique (family_id, user_id)`

One row per child or elder and family, holding the latest position and nothing else:
each new position overwrites the one before. There is no `location_updates` table and
no history. A row exists once the person has turned sharing on from their own phone;
`paused_at` is set while an elder has paused it, and a paused row has no position.

Clients can only read, and only the person the row is about and the adults of that
family. Rows are written by `start_location_share` (the person, if they are a child or
an elder there), `pause_location_share` (an elder) and `publish_location` (the person's
own position, onto their running shares). Triggers on `family_members` delete the row
when the person leaves the family or becomes an adult. See `docs/SECURITY.md`, section 7.

### `daily_check_ins`
- `family_id uuid not null references families(id) on delete cascade`
- `user_id uuid not null references profiles(id) on delete cascade`
- `started_at timestamptz not null default now()`
- `timezone text not null default 'UTC'`: the clock the person lives by, as their phone
  last gave it; a name the database does not know is stored as `UTC`
- `mood text null`: `good`, `okay` or `bad`
- `day date null`: the person's own calendar day the answer is for
- `answered_at timestamptz null`
- `reminded_on date null`: the last day the person was reminded
- `primary key (family_id, user_id)`

How an elder says they are today, for the adults of one family. One row per elder and
family, holding today's answer and nothing else: each answer overwrites the one before,
and `mood`, `day` and `answered_at` are emptied when the person's day ends. There is no
history. A row exists once the person has turned the check-in on from their own phone.

Clients can only read, and only the person the row is about and the adults of that
family. Rows are written by `start_daily_check_in` (the person, if they are an elder
there), `stop_daily_check_in` (deletes the row) and `answer_daily_check_in` (the
caller's answer, onto every family they turned it on for). Triggers on `family_members`
delete the row when the person leaves the family or stops being an elder. A trigger
writes `check_in_bad` for the adults of the family when the answer becomes `bad`, once
a day. `private.tend_daily_check_ins()` runs every ten minutes (`pg_cron`, job
`ounira-daily-check-ins`): it empties the answers of days that are over, and writes
`check_in_reminder`, once, for whoever has not answered between ten and noon by their
own clock. See `docs/SECURITY.md`, section 8.

### `notifications`
- `id uuid primary key default gen_random_uuid()`
- `user_id uuid not null references profiles(id) on delete cascade`
- `family_id uuid null references families(id) on delete cascade`
- `type text not null`: one of `event_added`, `event_assigned`, `event_needs_carer`,
  `event_changed`, `event_cancelled`, `event_reminder`, `event_response`,
  `event_charge_taken`, `location_started`, `location_paused`, `location_resumed`,
  `check_in_bad`, `check_in_reminder`, `intake_due`, `intake_due_child`, `intake_skipped`,
  `intake_unconfirmed`, `medication_ran_out`, `medication_buy`, `medication_restocked`,
  `member_joined`, `role_changed`, `kind_changed`
- `data jsonb not null default '{}'`: the few facts needed to say it (event id, title and
  start, who did it, the answer, the person's name, the new role or kind)
- `read_at timestamptz null`
- `created_at timestamptz not null default now()`

There is no stored title or body: the app writes the sentence from `type` and `data` in
the reader's language (`src/features/notifications/notification-text.ts`).

Rows are written only by triggers (`private.notify`), on `event_participants`, `events`,
`location_shares` and `family_members`; nobody is told about what they did themselves.
"An event moved" is a deferred constraint trigger: it runs at the end of the change, when
who is in the event is settled. The recipient can read their rows, set `read_at` and
delete them; nobody else can do anything with them. A person's rows older than 90 days
are deleted when a new one is written for them.

What reaches a person also follows their kind in that family: no answers reach a child,
and no news of where people are reaches a child or an elder. A change to a person's own
role or kind always reaches them.

Asking an adult to look after an event (decided 2026-12-14,
`supabase/tests/database/11_event_charge_requests.test.sql`):
- An adult put in charge of an event by somebody else gets `event_assigned` in place of
  `event_added`, and their answer stays `pending` until they give it. The answer reaches
  the person who wrote the event as `event_response`.
- An event with nobody in charge writes `event_needs_carer` for every adult of the family
  whose role may take it (`owner`, `admin`, `member`), except the person who made the
  change. It is a deferred constraint trigger, looked at when the change ends: when an
  event is written, and when whoever was in charge stops being so, is taken out, or leaves
  the family. An event that is over asks for nobody, and one that already waited is not
  asked about again each time it is edited.
- When someone becomes responsible for the event, the `event_needs_carer` rows nobody has
  read yet are deleted: the question is answered.
- Whoever is in charge and answers `not_going` stops being in charge
  (`event_participants_settle_charge`,
  `supabase/tests/database/12_decline_releases_charge.test.sql`); their answer stays on
  the event. If that leaves the event with nobody, the rule above asks the other adults,
  the person who wrote the event among them. `maybe` from someone in charge changes nothing. Someone
  given the event again by another person after saying no goes back to `pending` and is
  asked again.
- An adult in an event who answers `going` or `maybe` and is not in charge of it is put
  in charge by that answer (`20261214120000_answer_takes_charge_back.sql`): someone who
  said no and can go after all only has to say so, and no adult shows as going to an
  event nobody looks after. It holds for the roles that may take an event; a `viewer`
  answers for themselves and nothing else. The person who wrote the event gets
  `event_charge_taken`.

Reminders: `private.send_event_reminders()` runs every ten minutes (`pg_cron`, job
`ounira-event-reminders`) and writes `event_reminder` for everyone in an event who has
not said no: the day before (between 24 and 12 hours ahead), and within the hour before
it starts. An all-day event is announced once, the evening before, by the clock of the
timezone it was written in. An event written at the last minute is not announced again.
`private.event_reminders (event_id, user_id, lead)` records what has gone out, so that
nothing goes twice; it is not reachable from the API.

### `notification_preferences`
- `user_id uuid primary key references profiles(id) on delete cascade`
- `events`, `responses`, `location`, `wellbeing`, `medication`, `family boolean not null default true`: the
  kinds of news; one that is off is not written at all. `wellbeing` is an adult being
  told that an elder is not well, and an elder being reminded to say how they are; it
  never reaches a child
- `push boolean not null default true`: whether news also reaches the person's phones
- `updated_at timestamptz not null default now()`

A missing row means everything on. The person reads and writes their own row only.

### `push_tokens`
- `token text primary key`: an Expo push token, checked by format
- `user_id uuid not null references profiles(id) on delete cascade`
- `platform text not null` (`ios` or `android`)
- `scheduled_intakes timestamptz[] not null default '{}'`: the moments this phone has set its own medication reminder for (at most 64)
- `updated_at timestamptz not null default now()`

No client can read or write the table. `register_push_token` gives a phone to whoever is
signed in on it now; `unregister_push_token` removes the caller's own. `private.notify`
sends to the recipient's tokens through Expo's push service with `pg_net`.
`report_scheduled_intakes(token, moments)` lets a phone say which of its owner's doses it
will announce itself (`20261214150000_local_medication_reminders.sql`). The server leaves
out its own push for an `intake_due` only when every phone of that person says so; the
notification inside the app is written either way.

## 3. Relationships

- `auth.users` 1:1 `profiles`.
- `profiles` many-to-many `families` through `family_members`.
- `families` 1:N `events`, `event_series`, `medications`, `invitations`; 1:1 `custody_schedules`.
- `event_series` 1:N `events` (its times).
- `events` many-to-many `profiles` through `event_participants`.
- A `profile` that is a child or an elder in a family can have `medications` there, and `medication_intakes` drawn from them.
- A `profile` that is a child or an elder in a family can have one location share with it.
- `notifications` belong to one recipient.

## 4. Indexes

Add indexes for common access paths:
- `family_members(user_id)`
- `family_members(family_id, user_id)`
- `events(family_id, starts_at)`
- `event_participants(event_id, user_id)`
- `event_participants(user_id)`
- `medications(family_id, user_id)`
- `medication_intakes(due_at)`
- `invitations(family_id, status, expires_at)`
- `notifications(user_id, created_at desc)`
- `location_shares(user_id)` (the unique `(family_id, user_id)` covers reads by family)

Review query plans before adding speculative indexes.

## 5. RLS policy model

Enable RLS on all tables exposed through Supabase APIs.

General rules:
- Profiles: user can read/update their own profile; limited profile visibility for users sharing a family may be allowed only for fields needed by the product.
- Families: only members can read; creation must create the creator's owner membership atomically.
- Family members: members can see the roster; only owner/admin can manage membership, subject to owner safeguards.
- Invitations: only authorized family roles can create/revoke/list; acceptance must validate the token and recipient securely.
- Events: an adult reads every event of their families; a child or an elder only the events they are in (an elder also those they wrote). Writes depend on role and on kind: see `docs/SECURITY.md`, section 4.
- Repeating events: the adults of the family read its series, and whoever wrote one reads their own; written only through functions.
- Custody: readable by the adults of the family; written only through `save_custody`.
- Medication: readable by the person who takes it and by the adults of the family; written only through functions, by the adults whose role writes.
- Participant/assignment rows: validate that the target user belongs to the event/task family.
- Location: a share is readable by the person it is about and by the adults of that family; only the person's own phone starts it and feeds it.
- Notifications: recipient-only access.

Do not use a client-supplied `family_id` as proof of authorization. Avoid RLS policies that recursively query the same protected table without a safe helper strategy. Review policies with tests using multiple users and multiple families.

## 6. Migrations and data integrity

- Use versioned SQL migrations.
- Never edit an already-applied migration in a shared environment; create a new migration.
- Add constraints and indexes deliberately.
- Use transactions for multi-step operations such as family creation and invitation acceptance.
- Add updated-at triggers only where needed.
- Document any SECURITY DEFINER function, its fixed `search_path`, privileges and threat model.
- Never use the Supabase service-role key in the mobile client.

SECURITY DEFINER functions in use. All set `search_path = ''`, are revoked from
`public` and `anon`, and identify the caller with `auth.uid()`:
- `private.handle_new_user` (trigger): creates the profile from validated sign-up metadata.
- `private.family_role`, `private.is_family_member`: let policies ask about the caller's own membership without recursion.
- `get_family_members`: the roster with display name, kind and the path of each person's photo only, for members of that family.
- `create_family`, `update_member_role`, `remove_family_member`, `leave_family`: membership changes.
- `delete_family`: the owner deletes the family and all it holds, by writing its name.
- `create_invitation`, `revoke_invitation`, `accept_invitation`: invitations.
- `create_event`, `update_event`, `delete_event`, `respond_to_event`: events and attendance.
- `take_event_charge`: the caller becomes responsible for an event in one step, joining it if needed and recorded as going. Same roles as editing; nobody else's participation changes.
- `private.set_event_participants`: shared by the two functions that write participants; not callable by clients.
- `private.remove_departed_participant` (trigger): drops a person's participations when their membership ends.

## 7. Open decisions

Before production, define:
- Whether an adult may answer an intake for an elder they are with (today only the elder answers).
- Owner transfer and family deletion workflow.
- Who may read `family_audit_log`.
- Whether to add email or deep-link invitations alongside shared codes.
- Data retention and account deletion policy.
- Telling adults when a phone has stopped sending its location (needs data from real phones first: a phone that is not moving sends nothing either).
