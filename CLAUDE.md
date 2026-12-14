# OUNIRA — Claude Code Project Instructions

## 1. Product identity

**Product:** Ounira  
**Tagline:** Closer to what matters.  
**Category:** Family organization and coordination  
**Platforms:** iOS and Android  
**Business model:** Freemium  
**Languages at launch:** Spanish (`es`), Catalan (`ca`), English (`en`)

Ounira helps families coordinate everyday life, shared responsibilities and care. It is not merely a task manager or calendar. It is a trusted shared space for the people who matter.

The product must support different family realities without assuming that every family has the same structure:
1. Siblings and relatives coordinating care for older parents.
2. Separated or co-parenting families coordinating custody, school pickups and activities.
3. Families organizing everyday schedules, tasks and commitments.

Use inclusive language. Never assume a family consists of two parents and children.

## 2. Product principles

- Human and calm: reduce stress rather than create more notifications.
- Clarity: every event and task should make responsibility obvious.
- Consent and privacy: especially for location sharing and family membership.
- Low friction: common actions should be quick and understandable.
- Flexible family structures: support different relationships and household arrangements.
- Reliable foundations: security, data integrity and accessibility are product features.
- Premium restraint: polished, warm and purposeful; never decorative at the expense of usability.

## 3. Non-negotiable decisions

- Build for iOS and Android using React Native, Expo and TypeScript.
- Use Expo Router for navigation.
- Use Supabase with PostgreSQL for authentication, database and backend capabilities.
- Enforce authorization in the backend and with Supabase Row Level Security (RLS). UI checks are never security boundaries.
- A user may belong to multiple families.
- Any authenticated user may create a family and invite other people, subject to sensible abuse protections.
- Location is for the people a family looks after. Each member of a family is an adult, a child or an elder (decided 2026-12-13). A child's or an elder's own phone shares where they are, continuously and in the background, with the adults of that family and with nobody else. It is turned on from that person's phone, an elder can pause it, and only the latest position is kept. Adults do not share their location. Do not retain location history.
- An elder sees the whole app in larger print (text, buttons, fields).
- What a person sees and does follows their kind (decided 2026-12-14). An event belongs to the people chosen for it: it says whose it is, chosen among the family's children and elders, and separately which adults are in charge of it. An adult put in charge by someone else is told and asked to confirm whether they can go; an event left with nobody in charge, also because whoever had it says they cannot go, asks the family's adults who can take it; an adult who says they are going is in charge (decided 2026-12-14). An adult sees the family's whole calendar; a child or an elder sees only the events they are in. A child or an elder is not asked whether they are coming: the event is made for them, shows on their phone, and they are reminded of it. A child creates and changes nothing. An elder may write events, and change only those. A child cannot leave a family on their own; an adult takes them out.
- An elder can tell the adults of a family how they are today: good, so-so or bad, with one tap (decided 2026-12-14). The elder turns it on from their own phone, after reading who will see it, and can turn it off. Once answered, the question leaves their Home until the next day. Only the adults of that family see the answer; they are told when it is "bad", and only then. Only today's answer is kept: it is erased when the person's day ends, and there is no history. It is how someone says they feel, not a medical record and not an emergency service, and the app says so.
- Medication takes the place of tasks (decided 2026-12-14). The adults of a family write down the medicines a child or an elder of the family takes: what, how much, at what times, on which days and until which day, or with no end. Everything due at the same time is one moment, announced once and shown together. An elder's phone tells them it is time and asks whether they have taken it; a child's medicine is the adults' to give, so the adults are the ones told and one of them answers. The adults are told when the answer is no, when nobody answers within the hour, and when a medicine has run out (an elder can say so of their own). A medicine that has run out is something to buy: whoever looks after it is reminded once a day until someone says there is some again, the elder for their own and the adults for a child's; the elder or an adult says so, the adults always see what an elder is out of, and they are told when there is some again. What was taken is kept for two days and then deleted; a medicine with a last day stops being announced after it and is removed two days later. It is a reminder the family writes for itself: not a prescription, not medical advice, and the app says so.
- A family says who it looks after (decided 2026-12-14): children, elders, and whether the custody of the children is shared. It is asked when the family is created, several can be marked or none, and whoever manages the family can change it. It assumes nothing about who is in the family: it turns on what is useful to it, and sharing custody is what turns custody on.
- Shared custody is a pattern that repeats (decided 2026-12-14): which adult of the family has the children on each day of a cycle of one, two or four weeks. Any adult of the family whose role writes can change it; the other adults are told, and it says who changed it last and when. What there is to know about a child's medication goes to whoever has the children that day (to every adult on a day with nobody written down). Location is not affected: every adult of the family sees where a child is, on any day.
- The owner of a family can delete it (decided 2026-12-14). Everything the family holds goes with it, for everyone, and cannot be brought back; the people keep their accounts and their other families. It is the owner's alone, the app says what goes before asking, and the family's name has to be written to confirm. The others are told.
- An event can repeat (decided 2026-12-14): on chosen days of the week, every week or every other week, until a day or with no end. Each time is an ordinary event. In a family that shares custody it can be left in the charge of whoever has the children that day, and follows the custody when it changes. People are told once about the whole of it, not once per time. One time can be changed or removed on its own. Where custody is shared, the adults' calendar shows who has the children each day.
- An elder's phone also sets the reminders of their own medication itself, three days ahead, so that they ring without a connection (decided 2026-12-14). The server then leaves out its own push for the moments the phone says it has set.
- Launch languages: Spanish, Catalan and English. No user-facing string should be hardcoded in a screen.
- Monetization is freemium, but do not invent paywalls or subscription restrictions without an approved product decision.
- Keep the product useful when location permission is denied or unavailable.

## 4. Core MVP

### P0 — required foundation
- Authentication and profile.
- Create a family.
- Join a family through an invitation.
- Membership in multiple families and family switching.
- Family roles and permissions.
- What a family looks after, asked when it is created, and shared custody of the children.
- Shared calendar and event details, including events that repeat on days of the week.
- Event participants and attendance confirmation.
- Medication of the children and elders a family looks after: medicines, doses and times, reminders and confirmation.
- Member kinds (adult, child, elder) and location of the children and elders a family looks after, visible to its adults.
- The elders' daily check-in ("How are you today?"), visible to the adults of the family.
- In-app notification foundation and notification preferences.
- Language and basic account settings.

### P1 — after the core is stable
- Richer recurrence (monthly, by date, exceptions for holidays).
- Better calendar filters and agenda views.
- Activity feed.
- Push notifications.
- More granular family administration.
- Premium plan foundations, only after product rules are defined.

### Explicitly out of scope until separately approved
- Full chat or social network.
- Video calls.
- Location history, and continuous location of anyone who is not a child or an elder of the family.
- Medical records or clinical decision support. The elders' daily check-in is neither: three answers, today's only. Medication is neither: it reminds of what the family wrote and asks whether it was taken. Do not add symptoms, diagnoses, notes, interactions, dose advice, a history of adherence or trends to either without a product decision.
- Tasks (replaced by medication on 2026-12-14).
- AI assistants.
- Payments and subscription billing implementation.
- Public family profiles or discoverability.

## 5. Technical baseline

- React Native + Expo + TypeScript.
- Expo Router.
- Supabase Auth and PostgreSQL.
- Supabase RLS on every user/family-scoped table.
- A feature-oriented source structure.
- Centralized design tokens and reusable UI primitives.
- i18n from the beginning.
- Form validation at the UI boundary and again on trusted server/database boundaries where applicable.

Do not add libraries casually. Check current project dependencies and installed skills before selecting a package. Prefer Expo-compatible packages and official documentation.

## 6. Design identity

Ounira's supplied family symbol is the official logo. Do not redesign, reinterpret, stretch, crop, rotate or distort it.

Brand direction:
- Premium, warm, minimal, human and international.
- Forest green as the central brand color.
- Warm off-white and neutral surfaces.
- Dark charcoal typography.
- Restrained sage/green supporting tones.
- Generous whitespace, clear hierarchy and purposeful motion.

Logo variants:
- Primary: forest-green symbol on a light background.
- Reverse: white symbol on forest-green background.
- Monochrome: dark charcoal when needed.
- Symbol-only for app icon and compact contexts.
- Wordmark may pair the supplied symbol with the OUNIRA name; do not alter the symbol.

The interface should feel calm and confident. Avoid generic SaaS dashboards, excessive gradients, heavy glassmorphism, gratuitous rounded cards, emoji navigation and visual clutter. See `docs/DESIGN_SYSTEM.md`.

## 7. Architecture and code quality

- Keep UI, domain logic and data access separated.
- Use feature-based modules.
- Prefer small, composable components.
- Use strict TypeScript; avoid `any`.
- Use explicit types for database entities and domain models.
- Keep Supabase queries in repositories/services, not scattered across components.
- Never put secrets or service-role credentials in the client.
- Avoid duplicated business rules.
- Handle loading, empty, error, offline and permission-denied states.
- Add tests for critical domain logic and authorization-sensitive flows.

See `docs/ARCHITECTURE.md`, `docs/DATABASE.md` and the rules in `.claude/rules/`.

## 8. Security and privacy

Treat family data as private. Every read and write must be scoped to an authorized family membership or the user's own profile.

Location:
- Only children and elders of a family share, and only with the adults of that family. Never with non-members, never with other children or elders, never across families.
- It starts on the person's own phone, which must say plainly who will see it and that it also works with the app closed. Nobody can start it or send a position on someone else's behalf.
- An elder can pause it at any time, and the adults see that it is paused. A child cannot; it ends when an adult changes the child's kind or takes the child out of the family. A child cannot leave a family on their own.
- The phone must always show that it is being located (system indicator or notification).
- Keep only the latest position. Do not store a location trail.

Never rely on client-side role checks alone. Use RLS and trusted server-side validation. See `docs/SECURITY.md`.

## 9. Internationalization and accessibility

- All user-facing text must use translation keys.
- Provide `es`, `ca` and `en` translations.
- Avoid concatenating translated fragments.
- Support dynamic text expansion.
- Use semantic labels, accessible touch targets, sufficient contrast and screen-reader-friendly controls.
- Dates, times and numbers must respect locale and timezone.

## 10. Claude Code workflow

Before making changes:
1. Inspect the repository and current branch.
2. Read this file and the relevant files in `docs/` and `.claude/rules/`.
3. Inspect existing implementation and package versions. Do not assume the project is empty.
4. Check relevant installed skills and use them when applicable.
5. Identify the smallest coherent implementation plan.

While working:
- Do not rewrite unrelated code.
- Do not silently change product decisions, architecture or dependencies.
- Ask before introducing a significant new dependency or changing a core decision.
- Implement in small, reviewable steps.
- Keep documentation aligned with implementation.
- Never claim a feature is complete if it is only mocked.

After working:
1. Run relevant linting, type checks and tests available in the repository.
2. Fix issues caused by the change.
3. Summarize files changed, behavior implemented, checks run and known limitations.
4. Call out any manual setup still required.

## 11. Communication

Speak to the user in Spanish unless asked otherwise. Write code, identifiers, branch names and technical documentation in English. Be direct and explain trade-offs clearly. If a requirement is ambiguous and materially affects architecture, security or product behavior, ask one focused question rather than inventing a decision.
