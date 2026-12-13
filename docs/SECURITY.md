# Ounira — Security and Privacy Requirements

## 1. Security posture

Ounira stores sensitive family coordination information. Treat family membership, schedules, care arrangements and location data as private.

Security is enforced by trusted backend logic and PostgreSQL RLS. Client-side checks are usability features only.

## 2. Authentication and identity

- Use Supabase Auth.
- Never store passwords directly.
- Protect session tokens using supported secure platform storage.
- Handle sign-out and session expiry.
- Validate invitation acceptance against the authenticated identity.
- Do not expose private profile fields unnecessarily.
- Other family members see only a person's display name and avatar, through
  `get_family_members`. The rest of a profile is readable by its owner alone.
- Password reset uses a 6-digit code sent by email and typed into the app. The email
  contains no link, the answer never says whether an account exists, and a reset
  that fails leaves no session open.
- Email confirmation on sign-up and Apple/Google sign-in are not built yet.

## 3. Multi-family isolation

- A user can belong to multiple families.
- Every family-scoped query must be authorized against membership.
- Knowing a family UUID must never grant access.
- Test at least two unrelated families and multiple users.
- Prevent cross-family references when assigning participants or tasks.
- Audit role changes, invitation acceptance and ownership transfer.

## 4. Role-based authorization

Initial roles:
- `owner`
- `admin`
- `member`
- `viewer`

The exact permission matrix must be explicit and tested. Do not infer permissions from UI visibility.

Family administration, as implemented and tested in Phase 1
(`supabase/tests/database/02_families.test.sql`, `03_invitations.test.sql`):

| Operation | Owner | Admin | Member | Viewer |
| --- | --- | --- | --- | --- |
| See the family and its members | Yes | Yes | Yes | Yes |
| Rename the family | Yes | Yes | No | No |
| Create or revoke an invitation | Any role | Member or viewer only | No | No |
| Change someone's role | Anyone but themselves | Between member and viewer | No | No |
| Remove someone | Anyone but themselves | Members and viewers | No | No |
| Leave the family | No | Yes | Yes | Yes |

- Every family has exactly one owner: the person who created it. The owner role is
  never handed out by a role change or an invitation, and the owner cannot leave or
  be removed.
- Ownership transfer and family deletion are not built. Until they are, a family
  always keeps its original owner.
- Each rule is enforced by a database function (`create_family`,
  `update_member_role`, `remove_family_member`, `leave_family`, `create_invitation`,
  `revoke_invitation`, `accept_invitation`). Clients have no direct write access to
  membership or invitations. The copy of the matrix in
  `src/features/families/permissions.ts` only decides which controls are shown.
- Membership changes and invitation events are written to `family_audit_log`, which
  clients cannot read yet.
- Permissions for tasks and location are still to be defined with those features.

Events and attendance, as decided on 2026-12-13 and tested in Phase 2
(`supabase/tests/database/04_events.test.sql`):

| Operation | Owner | Admin | Member | Viewer |
| --- | --- | --- | --- | --- |
| See every event of the family and who takes part | Yes | Yes | Yes | Yes |
| Create an event | Yes | Yes | Yes | No |
| Edit or delete any event of the family, whoever wrote it | Yes | Yes | Yes | No |
| Answer their own attendance, when they take part | Yes | Yes | Yes | Yes |

- There are no private events: every member of a family sees all of its events.
- Nobody can answer attendance for someone else.
- Only members of the event's family can be participants. A person who leaves or is
  removed stops taking part in that family's events, and keeps no rights over the
  events they wrote there.
- Each rule is enforced by a database function (`create_event`, `update_event`,
  `delete_event`, `respond_to_event`, `take_event_charge`). Clients have no direct write access to events
  or participants. The copy in `src/features/events/permissions.ts` only decides
  which controls are shown.

## 5. Row Level Security

- Enable RLS on all exposed tables.
- Write explicit SELECT, INSERT, UPDATE and DELETE policies.
- Validate both old and new row relationships on updates.
- Avoid trusting client-supplied `user_id`, `family_id` or role values.
- Keep SECURITY DEFINER functions minimal, documented and locked to a safe `search_path`.
- Never expose the service-role key in the app.
- Test policies with different users, roles and families.

## 6. Invitation security

- Use high-entropy, unguessable invitation tokens.
- Store token hashes rather than raw tokens where possible.
- Set expiry.
- Support revocation.
- Prevent replay and multiple acceptance.
- Verify intended email/identity when an invitation is email-bound.
- Rate-limit creation and acceptance endpoints where possible.
- Do not leak whether arbitrary email addresses have accounts.

As implemented in Phase 1:
- An invitation is a 12-character code (60 random bits, Crockford base32, shown as
  `XXXX-XXXX-XXXX`) that the inviter passes on themselves. It is not bound to an
  email address, so no email is stored and nothing reveals who has an account.
- Only a SHA-256 hash is stored, and clients cannot read it. The code is shown once.
- Single use, expires after 7 days, revocable while pending.
- Wrong, expired, used and revoked codes get one identical answer.
- A code stops working if the person who issued it has left, been removed or lost
  the permission to invite at that role.
- Abuse protection, not plan limits: 10 failed attempts per person per hour, 20
  pending invitations per family, 50 families created per person.

## 7. Location privacy

Location is particularly sensitive.

Required safeguards:
- Explicit opt-in before any sharing.
- Clear explanation of audience and duration.
- Sharing can be revoked at any time.
- Shares expire automatically.
- Only authorized members can read an active share.
- Do not store location history by default.
- Do not collect location when the feature is inactive.
- Handle OS permission changes.
- Display update time and accuracy where useful.
- Avoid exposing exact coordinates in logs, analytics or crash reports.

Do not implement continuous background tracking unless separately approved with a documented privacy, battery and platform-permission review.

## 8. Data minimization and retention

- Collect only data needed for product functionality.
- Avoid storing sensitive medical details.
- Do not include private event details in push notification previews by default.
- Define retention and deletion behavior before launch.
- Support account deletion and explain what happens to shared family records.
- Do not add analytics fields containing message text, exact location or other sensitive content.

## 9. Client and operational security

- Keep secrets out of source control and client bundles.
- Use separate development and production environments.
- Validate input at trusted boundaries.
- Protect against injection by using parameterized queries and safe APIs.
- Avoid logging tokens, credentials, personal data or coordinates.
- Keep dependencies updated through a deliberate review process.
- Review Supabase logs and access policies before release.

## 10. Threat scenarios to test

- User guesses or obtains another family's ID.
- Removed member attempts to read old family data.
- Viewer attempts to create or edit records.
- Invitation token is expired, revoked or reused.
- User assigns an event participant from another family.
- User attempts to read another user's location.
- Location share expires but stale coordinates remain readable.
- User changes active family while a mutation is in progress.
- Client manipulates role or ownership fields.
- Account is deleted while the user owns a family.

## 11. Release gate

Do not release until:
- RLS is enabled and tested for every exposed table.
- Multi-family isolation tests pass.
- Invitation flows are protected.
- Location consent, expiry and revocation are verified.
- Secrets are absent from client builds and repository history.
- Account deletion and retention behavior are documented.
- Privacy disclosures match actual behavior.
