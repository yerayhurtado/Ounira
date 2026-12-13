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
- `avatar_url text null`
- `locale text not null default 'en'`
- `timezone text null`
- `created_at timestamptz not null default now()`
- `updated_at timestamptz not null default now()`

A profile is user-owned. Users may update their own profile only.

### `families`
- `id uuid primary key default gen_random_uuid()`
- `name text not null`
- `avatar_url text null`
- `created_by uuid not null references profiles(id)`
- `created_at timestamptz not null default now()`
- `updated_at timestamptz not null default now()`

### `family_members`
- `id uuid primary key default gen_random_uuid()`
- `family_id uuid not null references families(id) on delete cascade`
- `user_id uuid not null references profiles(id) on delete cascade`
- `role text not null check (role in ('owner','admin','member','viewer'))`
- `joined_at timestamptz not null default now()`
- `unique (family_id, user_id)`

A user may have multiple rows, one for each family. A partial unique index allows
exactly one `owner` row per family. Clients cannot insert, update or delete rows:
membership changes go through `create_family`, `update_member_role`,
`remove_family_member`, `leave_family` and `accept_invitation`, each of which checks
the caller's role. Owner transfer is not built; until it is, the owner cannot leave.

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
- Rows are written only by `create_event`, `update_event` and `delete_event`.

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

### `tasks`
- `id uuid primary key default gen_random_uuid()`
- `family_id uuid not null references families(id) on delete cascade`
- `created_by uuid not null references profiles(id)`
- `title text not null`
- `description text null`
- `due_at timestamptz null`
- `priority text not null default 'normal' check (priority in ('low','normal','high'))`
- `status text not null default 'open' check (status in ('open','in_progress','completed','cancelled'))`
- `completed_at timestamptz null`
- `created_at timestamptz not null default now()`
- `updated_at timestamptz not null default now()`

### `task_assignments`
- `id uuid primary key default gen_random_uuid()`
- `task_id uuid not null references tasks(id) on delete cascade`
- `user_id uuid not null references profiles(id) on delete cascade`
- `assigned_by uuid not null references profiles(id)`
- `assigned_at timestamptz not null default now()`
- `unique (task_id, user_id)`

Enforce same-family membership between task and assignee.

### `location_shares`
- `id uuid primary key default gen_random_uuid()`
- `family_id uuid not null references families(id) on delete cascade`
- `user_id uuid not null references profiles(id) on delete cascade`
- `status text not null check (status in ('active','revoked','expired'))`
- `started_at timestamptz not null default now()`
- `expires_at timestamptz not null`
- `revoked_at timestamptz null`
- `created_at timestamptz not null default now()`

A user must explicitly create a share. A share must expire. Prevent more than one ambiguous active share per user/family where appropriate.

### `location_updates`
- `id uuid primary key default gen_random_uuid()`
- `share_id uuid not null unique references location_shares(id) on delete cascade`
- `latitude double precision not null`
- `longitude double precision not null`
- `accuracy_meters double precision null`
- `recorded_at timestamptz not null`

This table stores only the latest location for an active share (`unique(share_id)`). Do not turn it into a location history table by adding multiple rows without a separate privacy review and explicit product approval.

### `notifications`
- `id uuid primary key default gen_random_uuid()`
- `user_id uuid not null references profiles(id) on delete cascade`
- `family_id uuid null references families(id) on delete cascade`
- `type text not null`
- `title text not null`
- `body text null`
- `data jsonb not null default '{}'::jsonb`
- `read_at timestamptz null`
- `created_at timestamptz not null default now()`

Only expose notifications to their recipient.

## 3. Relationships

- `auth.users` 1:1 `profiles`.
- `profiles` many-to-many `families` through `family_members`.
- `families` 1:N `events`, `tasks`, `invitations`.
- `events` many-to-many `profiles` through `event_participants`.
- `tasks` many-to-many `profiles` through `task_assignments`.
- `profiles` can create location shares within a family.
- `notifications` belong to one recipient.

## 4. Indexes

Add indexes for common access paths:
- `family_members(user_id)`
- `family_members(family_id, user_id)`
- `events(family_id, starts_at)`
- `event_participants(event_id, user_id)`
- `event_participants(user_id)`
- `tasks(family_id, status, due_at)`
- `task_assignments(user_id, task_id)`
- `invitations(family_id, status, expires_at)`
- `notifications(user_id, created_at desc)`
- `location_shares(family_id, user_id, status, expires_at)`

Review query plans before adding speculative indexes.

## 5. RLS policy model

Enable RLS on all tables exposed through Supabase APIs.

General rules:
- Profiles: user can read/update their own profile; limited profile visibility for users sharing a family may be allowed only for fields needed by the product.
- Families: only members can read; creation must create the creator's owner membership atomically.
- Family members: members can see the roster; only owner/admin can manage membership, subject to owner safeguards.
- Invitations: only authorized family roles can create/revoke/list; acceptance must validate the token and recipient securely.
- Events/tasks: only family members can read; writes depend on role and product policy.
- Participant/assignment rows: validate that the target user belongs to the event/task family.
- Location: only active, authorized shares are readable; users manage their own sharing consent.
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
- `get_family_members`: the roster with display name and avatar only, for members of that family.
- `create_family`, `update_member_role`, `remove_family_member`, `leave_family`: membership changes.
- `create_invitation`, `revoke_invitation`, `accept_invitation`: invitations.
- `create_event`, `update_event`, `delete_event`, `respond_to_event`: events and attendance.
- `take_event_charge`: the caller becomes responsible for an event in one step, joining it if needed and recorded as going. Same roles as editing; nobody else's participation changes.
- `private.set_event_participants`: shared by the two functions that write participants; not callable by clients.
- `private.remove_departed_participant` (trigger): drops a person's participations when their membership ends.

## 7. Open decisions

Before production, define:
- Role permissions for tasks and location (family administration and events are decided: see `docs/SECURITY.md` section 4).
- Whether task creators can edit after creation.
- Owner transfer and family deletion workflow.
- Who may read `family_audit_log`.
- Whether to add email or deep-link invitations alongside shared codes.
- Data retention and account deletion policy.
- Whether location is visible to all family members or a selected subset.
- Notification event taxonomy.
