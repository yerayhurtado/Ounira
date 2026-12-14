# Ounira — Development Roadmap

This roadmap is a proposed sequence, not a promise of dates. Prioritize security and reliable core workflows over feature count.

## Phase 0 — Repository and product foundation

- Inspect the repository and existing dependencies.
- Confirm Expo SDK and project structure.
- Add project instructions and documentation.
- Establish design tokens and reusable UI primitives.
- Add Spanish, Catalan and English localization foundations.
- Configure linting, formatting, TypeScript and tests.
- Prepare Supabase environments and migration workflow.

**Exit criteria:** app starts reliably, conventions are documented, and design/i18n foundations are in place.

## Phase 1 — Authentication and family spaces

- Sign up/sign in/sign out.
- Profile creation and editing.
- Create a family.
- Generate and accept invitations.
- Membership in multiple families.
- Family selector.
- Roles and permissions.
- RLS policies and multi-user tests.

**Exit criteria:** a user can securely create a family, invite another user and switch between family spaces without cross-family data leakage.

## Phase 2 — Calendar

- Calendar and agenda views.
- Event creation/editing/deletion.
- Participants and responsible members.
- Attendance responses.
- Timezone-safe display.
- Event filtering and empty/error states.

**Exit criteria:** family members can coordinate events and clearly see who is responsible and who has confirmed.

Status: built and verified in the browser against the local database, except event filtering, which has not been started. Not yet tried on a phone.

Events that repeat (2026-12-14): on days of the week, every week or every other week, until a day or with no end. Built and verified the same way. Each time is an ordinary event, laid out eight weeks ahead and kept at that distance by a daily job. Not built: monthly or by-date repetition, skipping holidays, and changing "this and the following ones" (it is one time, or all those still to come).

## Phase 2b — What a family looks after, and shared custody

Decided on 2026-12-14.

- Creating a family asks who it looks after: children, elders, shared custody. Several or none; whoever manages the family changes it later.
- A family that shares custody writes down which adult has the children each day of a cycle of one, two or four weeks. Any adult who writes can change it; the others are told, and it shows who changed it last.
- Home tells the adults who has the children today.
- The adults' calendar marks each day with the colour of whoever has the children, and names the colours.
- The owner of a family can delete it with everything it holds, by writing its name; the others are told.
- A child's medication news goes to whoever has the children that day. A repeating event can be left to whoever has them that day.
- Location does not change: every adult sees where a child is.

**Exit criteria:** two adults who share custody each hear about the children on their own days, without either of them having to forward anything.

Status: built. Verified in the browser against the local database and by database tests. Not built: one-off swaps of a single date (the pattern is changed instead), holidays, different patterns for different children (one pattern per family), and a history of changes (only the last one is shown).

## Phase 3 — Member kinds and location of the people a family looks after

Brought forward on 2026-12-13, ahead of tasks, and redefined: location is no longer an
optional, time-limited share between any members.

- Three kinds of member: adult, child, elder. The owner and admins assign them.
- A child's or an elder's phone shares where they are with the adults of the family,
  continuously, including in the background. Adults do not share.
- Turned on from the person's own phone. An elder can pause; a child cannot.
- Latest position only, no history. Access rules and their database tests.
- The Location tab: adults see where each child and elder is, on a map inside the app,
  and can ask the phone's maps app for the way there; a child or an elder sees their
  own sharing.
- An elder sees the whole app in larger print.

**Exit criteria:** only the adults of a family can see where its children and elders are, it cannot be started or fed by anyone but the person's own phone, and it keeps working with the app closed.

Status: built. Verified in the browser against the local database with an owner, an elder and a child, and by database tests. Not verified: anything on a real phone, and in particular background location, which needs a development build (it does not exist in Expo Go or on the web, where the position is only sent while the app is open). The map inside the app (added 2026-12-13) has not been seen on a phone either: the web build shows a stand-in where the map goes. On Android, builds other than Expo Go need a Google Maps API key before the map draws. The project is ready to be built for a phone with EAS (`eas.json`, steps in the README), and the generated iOS and Android projects were checked (background mode, permissions, translated permission texts), but no build has been made or installed yet. Known limit: closing the app by swiping it away stops the reading until it is opened again. Not built: alerts when someone stops sending, arrival and departure notices, and anything a child should see differently from an adult.

## Phase 3b — How the elders are today

Added on 2026-12-14, ahead of tasks.

- An elder turns on a daily question, "How are you today?", and answers with one tap:
  good, so-so, not well. Once answered it leaves their Home until the next day.
- The adults of the family see today's answer on Home and are told when it is "not
  well". Not answering tells nobody.
- Today's answer only, erased when the person's day ends. A reminder in the morning.

**Exit criteria:** an elder can say how they are in one tap, only the adults of their family can see it, and nothing of it is left the next day.

Status: built. Verified in the browser against the local database with two adults and two elders, and by database tests. Not verified: anything on a real phone, including the push notice and the morning reminder as they arrive. Not built: a way to call the person from the notice (profiles hold no phone number), telling the adults when an elder has not answered (decided against for now: false alarms), and any history.

## Phase 4 — Medication

Decided on 2026-12-14: medication takes the place of tasks, which were postponed on
2026-12-13 and are no longer planned.

- The adults write down the medicines of a child or an elder: what, how much, at what
  times, on which days, and until which day or with no end.
- Everything due at the same time is one moment: one reminder, one card, one answer.
- An elder is told on their own phone and answers; for a child the adults are told and
  one of them answers.
- The adults are told of a dose not taken, of one nobody confirmed within the hour, and
  of a medicine that has run out.
- What has run out is to be bought: a card on Home and a reminder each morning, to the
  elder for their own and to the adults for a child's, until the elder or an adult says
  there is some again.
- Home shows each person's medication at a glance; `/medication` holds the rest.

**Exit criteria:** a family can rely on each dose being announced once, at its time, to the right phone, and on hearing when one is missed.

Status: built. Verified in the browser against the local database and by database tests. Not verified: anything on a real phone, and in particular the reminder arriving at its time, which depends on push (see Phase 5). The reminder is sent by the server every minute. Since 2026-12-14 an elder's phone also sets the reminders of their own medicines itself, three days ahead (at most 48), so they ring without a connection, and the server leaves out its push for those moments. That part runs only in a native build and has never been run on a device. A medicine changed or removed by an adult can still ring on a phone that has not opened the app since. Reminders to the adults about a child's medicine are still the server's. Not built: an adult answering for an elder they are with, a history of what was taken (kept two days by decision), pauses or end dates for a treatment, and amounts left in the box.

## Phase 5 — Notifications and refinement

- In-app notification generation.
- Read/unread state.
- User notification preferences.
- Push notification groundwork and implementation if approved.
- Accessibility review.
- Performance and reliability pass.
- Analytics events with privacy review.

**Exit criteria:** notifications are relevant, controllable and do not expose private content to unauthorized users.

Status (2026-12-14): in-app notifications are built and verified in the browser against the local database and by database tests: the bell with its count, the list, read and unread, preferences for four kinds of news, and notifications written by the database for events, answers, location sharing and family changes. Push is written but has never reached a phone: it needs a build of the app, the project linked to EAS (`eas init`), Android's Firebase credentials and an Apple Developer account for iOS. Reminders before an event (the day before and within the hour before) are written by a scheduled database job and verified by database tests and on the local database; they reach a phone only as far as push does. Views by kind of person (adult, elder, child) are built and verified in the browser: see `docs/DESIGN_SYSTEM.md`, section 8, and `docs/SECURITY.md`, section 4. Not built: telling adults when a phone has stopped sending its location, choosing when to be reminded, and notifications about tasks (tasks do not exist yet).

## Phase 6 — Private beta

- Test with varied family structures and real workflows.
- Validate onboarding and invitation comprehension.
- Test low-connectivity and permission-denied scenarios.
- Collect usability feedback.
- Fix critical bugs and confusing interactions.
- Review privacy policy, terms and data deletion processes before public release.

## Later — Monetization and expansion

Freemium is the intended model, but exact entitlements and pricing are undecided. Do not implement arbitrary limits.

Potential later work, requiring product approval:
- Subscription and entitlement system.
- Premium family features.
- Richer activity history.
- Additional languages.
- Integrations.

## Definition of done

A feature is not done merely because its screen exists. It must include:
- Defined behavior and permissions.
- Loading, empty, error and success states.
- Input validation.
- Backend authorization.
- Tests for critical logic.
- Localization.
- Accessibility review.
- Documentation updates.
