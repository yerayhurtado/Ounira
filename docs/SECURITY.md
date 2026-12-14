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
- Prevent cross-family references when assigning participants or writing medicines.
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
| Say who the family looks after | Yes | Yes | No | No |
| Write the custody (adults only, where it is shared) | Yes | Yes | Yes | No |
| Create or revoke an invitation | Any role | Member or viewer only | No | No |
| Change someone's role | Anyone but themselves | Between member and viewer | No | No |
| Remove someone | Anyone but themselves | Members and viewers | No | No |
| Leave the family | No | Yes | Yes | Yes |
| Delete the family, by writing its name | Yes | No | No | No |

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
- Who may write medicines is decided: see section 9.

Member kinds, as decided on 2026-12-13 (`supabase/tests/database/06_member_kinds.test.sql`):
- Every membership has a kind: `adult` (the default), `child` or `elder`. The kind says
  whether the family looks after the person; the role still says what they may change.
  It belongs to the membership: a person can be looked after in one family and be an
  adult in another.
- Only the owner and admins change kinds, through `set_member_kind`, with the same
  reach they have over roles (the owner over everyone else, an admin over members and
  viewers). Nobody changes their own kind.
- The owner and admins are always adults: a child or an elder is a member or a viewer,
  and cannot be promoted to admin while they are one. A family therefore always has an
  adult.
- Every change of kind is written to `family_audit_log`.

Events and attendance, as decided on 2026-12-13 and tested in Phase 2
(`supabase/tests/database/04_events.test.sql`):

| Operation | Owner | Admin | Member | Viewer |
| --- | --- | --- | --- | --- |
| See every event of the family and who takes part | Yes | Yes | Yes | Yes |
| Create an event | Yes | Yes | Yes | No |
| Edit or delete any event of the family, whoever wrote it | Yes | Yes | Yes | No |
| Answer their own attendance, when they take part | Yes | Yes | Yes | Yes |

These are the rules by role, and they hold for adults. What a person is in the family
(their kind) narrows them (decided 2026-12-14):

| | Adult | Elder | Child |
| --- | --- | --- | --- |
| Reads | Every event of the family | The events they are in, and those they wrote | The events they are in |
| Creates an event | By role | By role | No |
| Edits or deletes | By role, any event | Only the events they wrote | No |
| Takes charge of an event | By role | Only in the events they wrote | No |
| Answers attendance | Yes | No: they are simply in it | No: they are simply in it |
| Leaves the family | Yes (not the owner) | Yes | No: an adult takes them out |

- An event belongs to the people chosen for it. A child or an elder never reads an event
  they are not in, nor who takes part in it: the row-level rule on `events` asks
  `private.can_see_event`, and the rule on participants follows from it. This is what
  keeps one person's appointment out of another's phone, and an adults' matter out of a
  child's.
- A child or an elder is not asked whether they are coming. Their place in an event is
  written as `going` and stays so, also when the time of the event changes; their own
  "no" or "maybe" is refused. An adult who becomes a child or an elder stops being
  waited for.
- The rules by kind are guards on the tables themselves (triggers on `events`,
  `event_participants` and `family_members`), so they hold whatever function does the
  writing.
- A child cannot leave a family on their own, because leaving would end the sharing of
  their location. An adult removes them, or changes their kind.
- Nobody can answer attendance for someone else.
- Only members of the event's family can be participants. A person who leaves or is
  removed stops taking part in that family's events, and keeps no rights over the
  events they wrote there.
- Each rule is enforced by a database function (`create_event`, `update_event`,
  `delete_event`, `respond_to_event`, `take_event_charge`). Clients have no direct write access to events
  or participants. The copy in `src/features/events/permissions.ts` only decides
  which controls are shown.

Deleting a family is the most a person can do to other people's data in the app, so it
is the owner's alone and goes only through `delete_family(p_family_id, p_name)`: the
function checks the caller is the owner and that `p_name` is the family's name, and
there is no policy that lets anyone delete a family row directly. It leaves nothing of
the family behind, and tells everyone who was in it. Covered by
`supabase/tests/database/18_delete_family.test.sql`.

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

Location is the most sensitive data Ounira holds. The model was decided on 2026-12-13
and replaces the earlier one (optional, time-limited sharing between any members).

Who shares and who sees:
- Only a child or an elder of a family shares where they are, and only with the adults
  of that family. Other children and elders do not see it. Other families do not see it,
  even one the same person also belongs to.
- Adults do not share their location at all.
- Row Level Security on `location_shares` allows reading a row to the person it is about
  and to adults of that family (`private.is_family_adult`), and to nobody else.

How it starts and stops:
- It starts on the person's own phone, from the Location tab, after the screen has said
  who will see it and that it also works with the app closed. `start_location_share`
  refuses anyone who is not a child or an elder in that family, and there is no way to
  start it or to send a position for somebody else, whatever the caller's role. An adult
  decides who is a child or an elder; the phone in that person's hand is what shares.
- An elder can pause and resume (`pause_location_share`). Pausing erases the position,
  and the adults see that it is paused.
- A child cannot pause, and cannot leave the family on their own. For a child it ends
  when an adult changes their kind back to adult or removes them from the family. In
  both cases the row and its position are deleted by a trigger.
- The operating system can always take the permission away. The app then says so on that
  phone, and the adults see a position that stops being updated.

What is kept:
- Only the latest position: one row per person and family, overwritten by each new
  position, stamped with the server's time. There is no location history, and no table
  that could hold one. Do not add one without a separate privacy review and explicit
  product approval.
- Coordinates never go into logs, analytics or crash reports.
- The map inside the app is the phone's own (Apple Maps on iOS, Google Maps on Android).
  To draw it, the phone asks that provider for the map of an area; Ounira does not send
  it who is there, their name or their family. The map never shows or reads where the
  adult's own phone is. Coordinates are handed to another app only when an adult taps
  "Get directions", which opens the phone's maps app at that position.

On the phone:
- The position is read in the background by a task (`expo-location` with
  `expo-task-manager`) that does one thing: send it. The system shows that it is
  happening (a persistent notification on Android, the location indicator on iOS).
- The phone reads its position only while a share of its owner is running. If the server
  answers that nothing took the position (paused, or ended by an adult), the task stops
  itself. Signing out stops it, and so does a position that arrives when nobody is signed
  in on the phone (a session that ended while the app was closed).
- The task is declared in the app's entry file (`index.js`), before the router: the
  system can start the app with no screen just to deliver a position, and then no route
  file is loaded.
- On Android 13 and later the notice needs the permission to show notifications, so it
  is asked for together with the location. Refusing it does not stop the sharing;
  Android then lists it among the active apps instead.
- What iOS shows when it asks for the location is written in English, Spanish and
  Catalan (`assets/permissions/`), and says who will see it and that it also works with
  the app closed.
- A limit of the platforms, not a choice: if the person closes the app by swiping it
  away, the phone stops reading its position until the app is opened again (always on
  iOS; on Android it depends on the manufacturer). The adults then see an old "last
  seen" time, not a pause. A child can therefore stop being located this way. Telling
  the adults when a phone has stopped sending is not built yet.
- The key that decrypts the stored session is kept in the Keychain / Keystore as
  "after first unlock, this device only", so a locked phone in a pocket can still send
  its position. It is not included in backups; restoring a phone means signing in again.
- Without the "always" permission, or on a build that has no background location (the
  web, Expo Go), the position is sent only while the app is open, and the app says so.

Before release: the stores review background location (Google Play asks for a
declaration and a video; Apple asks for the reason for "always"). A child's account and
an elder's consent also have legal requirements (in Spain, parental consent for minors
under 14; an elder is an adult and must agree themselves) that need review before
launch.

## 8. How the elders are today

Decided on 2026-12-14. An elder can tell the adults of a family how they are, once a
day, with one of three answers: good, so-so, bad. How a person feels is data about
their health, so it is held to the same rules as their location, and to less of it.

- It is off until the elder turns it on, on their own phone, after reading who will see
  the answer, that the adults are told when it is "bad", and that only today's answer is
  kept. They can turn it off from their account; what they last said is erased with it.
- Nobody answers for someone else, whatever their role: `answer_daily_check_in` writes
  the caller's own rows and nothing else, and clients cannot write the table.
- Only the adults of that family read the answer, and the person themselves. Not another
  elder, not a child, not another family the person also belongs to unless they turned
  it on there too.
- Only today's answer exists: one row per person and family, each answer overwrites the
  last, and the row is emptied when the person's own day ends (their timezone, as their
  phone gave it; checked every ten minutes). There is no history, and no table to build
  one from. The app applies the same rule to what it shows, so a late clean-up never
  shows yesterday's answer as today's.
- The adults are told when the answer is "bad", once a day, and only then. Not
  answering tells nobody anything. The sentence on the phone's lock screen names nobody
  and no answer ("Someone you look after is not feeling well.").
- The elder is reminded once, between ten and noon by their own clock, on a day they
  have not answered. They can turn that reminder off.
- It ends when the person leaves the family or stops being one of its elders.
- It is not an emergency service and the app does not present it as one: someone who
  says they are not well is told their family can see it, and to call them or the
  emergency services if they need help now.

Rules are covered by `supabase/tests/database/13_daily_check_ins.test.sql`.

Before release: the answer is health data under the GDPR (a special category), so the
consent text, the privacy notice and the legal basis need review together with the
location ones.

## 9. Medication

Decided on 2026-12-14. A family writes down the medicines of the children and elders it
looks after, and Ounira reminds of each dose and asks whether it was taken. What a
person takes is data about their health.

- A medicine is written, changed and deleted by the adults of the family whose role
  writes (owner, admin, member), through `save_medication` and `delete_medication`.
  Never by a child or an elder, never by an adult who only reads, and only for someone
  who is a child or an elder of that family. Clients cannot write the tables.
- A medicine and its intakes are read by the adults of the family and by the person who
  takes it. Not by another child or elder, not by another family.
- Who answers "was it taken?" follows the kind. An elder answers for themselves and
  nobody answers for them. A child does not answer: an adult who writes medicines does.
- An elder can say a medicine of theirs has run out, and that they have it again; the
  adults who write medicines can say both of anyone's. A child can say neither.
- A medicine that has run out is to be bought. Once a morning, until someone says there
  is some again, the elder is reminded of their own and the adults of a child's; the
  child is not. The adults read what an elder has run out of like the rest of the
  medicine, and are told when there is some again.
- Who is told: at the time, the elder; for a child, the adults of the family and not
  the child. The adults are told when the answer is "not taken" (and, for a child, which
  adult said so), when an hour passes with no answer, when a medicine runs out and when
  there is some again. Once
  the dose is taken or the medicine restocked, what nobody had read yet is withdrawn.
- The sentence on the phone's lock screen names no medicine and no person ("It is time
  for your medication."). The name of the medicine is only inside the app, to the people
  who may read it.
- Retention: an intake and its answer are deleted 48 hours after its time. A medicine
  written with a last day is deleted two days after that day, and the form says so. There is no
  history of adherence, and nothing to build one from. Medicines and intakes go when the
  person leaves the family or becomes one of its adults.
- It is a reminder, not advice. The app stores what the family typed (a name, "1 pill")
  and never interprets it; both the form and the medicines screen say that it does not
  replace a health professional. Do not add interaction checks, dose suggestions or
  anything that could be read as clinical guidance.
- The reminder depends on the server's schedule and on push reaching the phone. It must
  not be presented as guaranteed.
- An elder's phone also sets the reminders of their own medicines itself, three days
  ahead. They carry the same sentence as the push: no medicine, no person. The phone
  tells the server which moments it has set, for its own token only, and the server then
  sends no push for those; nobody can say it for another person's phone. They are removed
  when the person signs out, turns medication news off, or stops being an elder there.
- Where custody is shared, news about a child's medication goes only to the adult who has
  the children that day. It decides who is told, not who may read: every adult of the
  family still reads the child's medicines and answers for them.

Rules are covered by `supabase/tests/database/14_medications.test.sql`,
`15_local_reminders.test.sql` and `16_family_care_and_custody.test.sql`.

Before release: health data under the GDPR, and for a child the consent of whoever has
parental responsibility; review with the location and check-in texts. A medication
reminder may also fall under medical-device rules in some markets if it ever goes
beyond reminding: keep it a reminder.

## 9b. Custody

- Custody is the arrangement of the adults of a family: only they read it. A child or an
  elder of the family does not, and neither does anyone outside it.
- It is written only through `save_custody`, by an adult of the family whose role writes
  (not a viewer), and only names adults of that family. Each change tells the other
  adults who made it, and the row keeps who changed it last and when. There is no way to
  change it silently.
- It decides two things and no more: who hears about a child's medication on a day, and
  who is in charge of a repeating event left to "whoever has the children". It never
  narrows what an adult may read. In particular it does not touch location: every adult of
  the family sees where a child is on any day. This was asked and decided (2026-12-14);
  do not make location follow custody without a new decision.
- Only the current pattern is kept. There is no history of changes beyond the last one.
- An adult who leaves the family, or stops being one of its adults, is taken out of the
  pattern; those days are left with nobody, and then every adult is told as before.
- The app is not a legal record of a custody agreement and must not be presented as one.

Rules are covered by `supabase/tests/database/16_family_care_and_custody.test.sql` and
`17_event_series.test.sql`.

## 10. Data minimization and retention

- Collect only data needed for product functionality.
- Avoid storing sensitive medical details.
- Do not include private event details in push notification previews by default.
- Define retention and deletion behavior before launch.
- Support account deletion and explain what happens to shared family records.
- Do not add analytics fields containing message text, exact location or other sensitive content.
- An error screen shows people a translated explanation and, at most, the failure's short code (a PostgreSQL or HTTP status code, or the kind of crash), which names what failed and carries nobody's data. The raw message from the backend is shown only in development builds (`__DEV__`), never in a release.

Profile photos (decided 2026-12-13, `supabase/tests/database/08_avatars.test.sql`):
- A photo is seen by the person and by the people they share a family with, and by
  nobody else. It is stored in a private bucket: no file has a public address, and the
  app reaches one through a signed address that stops working after an hour.
- A person can add and delete files only in their own folder, and a profile can only
  point at a file in its owner's folder. Nobody can set or remove someone else's photo,
  whatever their role in the family.
- The original file never leaves the phone. What is uploaded is a 512-pixel JPEG drawn
  again from the picture's pixels, so it carries none of the original's metadata (where
  and when it was taken, the device).
- Choosing from the photo library uses the system's picker, which needs no permission
  and hands over only the chosen photo. The camera is asked for only when the person
  chooses to take a photo.
- Replacing or removing a photo deletes the old file. Still to do: delete a person's
  files when their account is deleted (account deletion is not built yet).

Notifications (decided 2026-12-13, `supabase/tests/database/09_notifications.test.sql`):
- A notification belongs to one person. Only they can read it, mark it as read or delete
  it. No client can write one: they come from triggers on what actually happened.
- A location notification says who started, paused or resumed sharing. It never carries
  a position.
- The push sent to a phone says only what kind of news there is ("There is news about an
  event you are part of", "You were put in charge of an event. Confirm whether you can
  go.", "An event in your family has nobody in charge. Can you take it?"), in the
  person's language. No title, name, place or time: a lock screen is read by whoever
  holds the phone. The details are read inside the app,
  after signing in.
- The push goes through Expo's push service, and from there Apple's and Google's. What
  they receive is the phone's push address, that generic sentence, and the id and type of
  the notification.
- A phone's push address is known to the server only while its owner is signed in on it,
  wants news on it and has allowed notifications. Signing out removes it first; signing
  in as someone else on the same phone takes it over. If signing out happens with no
  connection, the phone may still receive the generic sentence until then.
- Each person can turn off each of the four kinds of news, and the phone as a whole. A
  kind that is off is not written at all.
- The app asks for the notification permission only when the person taps "Allow
  notifications". Without it, news shows on the bell inside the app.

## 11. Client and operational security

- Keep secrets out of source control and client bundles.
- Use separate development and production environments.
- Validate input at trusted boundaries.
- Protect against injection by using parameterized queries and safe APIs.
- Avoid logging tokens, credentials, personal data or coordinates.
- Keep dependencies updated through a deliberate review process.
- Review Supabase logs and access policies before release.

## 12. Threat scenarios to test

- User guesses or obtains another family's ID.
- Removed member attempts to read old family data.
- Viewer attempts to create or edit records.
- Invitation token is expired, revoked or reused.
- User assigns an event participant from another family.
- User attempts to read another user's location.
- A child or an elder, or an adult of another family, attempts to read someone's location.
- An adult attempts to start, pause or feed a share on someone else's behalf.
- A child attempts to pause or delete their own share.
- A child attempts to leave the family, to end the sharing of their location.
- A child or an elder attempts to read an event they are not in, or who takes part in it.
- A child attempts to create, change or delete an event; an elder, one somebody else wrote.
- A child or an elder attempts to answer that they are not coming.
- A share is paused, or the person becomes an adult or leaves, but coordinates remain readable.
- An elder, a child or an adult of another family attempts to read how an elder is today.
- Anyone attempts to answer how someone else is, or to turn the check-in on for them.
- An answer is still readable the day after, or after the person turned the check-in off.
- A child, an elder, a viewer or an adult of another family attempts to write, change or delete a medicine.
- Another child or elder, or another family, attempts to read someone's medicines or intakes.
- An adult attempts to answer an elder's intake; a child attempts to answer their own.
- A child attempts to say a medicine has run out or that there is some again; an elder attempts it for someone else's.
- An intake is still readable more than two days after its time.
- A child, an elder, a viewer or an adult of another family attempts to write the custody of a family; anyone names in it someone who is not one of its adults.
- A child, an elder or another family attempts to read the custody.
- Custody is changed without the other adults being told.
- An admin, a member, a child or someone outside attempts to delete a family; the owner calls `delete_family` without the family's name or with another; a family row is deleted directly; something of a deleted family is still readable afterwards; another family of the same owner is touched.
- A child or a viewer attempts to write a repeating event; an elder, to change one somebody else wrote.
- A phone attempts to say which reminders another person's phone has set.
- User changes active family while a mutation is in progress.
- Client manipulates role or ownership fields.
- Account is deleted while the user owns a family.

## 13. Release gate

Do not release until:
- RLS is enabled and tested for every exposed table.
- Multi-family isolation tests pass.
- Invitation flows are protected.
- Location: who can read, starting on the person's own phone, pausing and ending are verified, on real devices as well as in the database.
- Secrets are absent from client builds and repository history.
- Account deletion and retention behavior are documented.
- Privacy disclosures match actual behavior.
