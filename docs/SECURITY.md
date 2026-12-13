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

Suggested baseline:
- Owner: full family administration, including ownership transfer and deletion subject to safeguards.
- Admin: manage routine family settings, invitations and members, but cannot take ownership or delete the owner account.
- Member: participate in events/tasks and create ordinary shared content according to product policy.
- Viewer: read-only access.

This is a proposed baseline. Confirm exact operation-level permissions before production.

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
