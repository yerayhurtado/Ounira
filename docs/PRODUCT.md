# Ounira — Product Requirements

## 1. Overview

Ounira is a private family coordination app that helps people organize shared schedules, responsibilities and care.

**Tagline:** Closer to what matters.  
**Platforms:** iOS and Android  
**Business model:** Freemium  
**Initial locales:** Spanish, Catalan and English

Ounira is designed for varied family structures and relationships. A user can participate in more than one family space.

## 2. Problems to solve

### Care coordination
Relatives need to coordinate visits, appointments, errands and responsibilities for an older parent or another family member. Information often lives in fragmented chats and calendars, and people are unsure who is responsible.

### Co-parenting and separated families
Parents or caregivers need a shared, dependable view of custody arrangements, pickups, school events and activities. The product should support coordination without taking sides or exposing information beyond authorized members.

### Everyday family organization
Families need one simple place for shared events, tasks and commitments.

## 3. Target users and jobs to be done

- A sibling who needs to see who is accompanying a parent to an appointment.
- A caregiver who needs to assign and confirm a school pickup.
- A parent who needs to check the family schedule and upcoming responsibilities.
- A family organizer who creates a family space and invites relatives.
- A person who belongs to multiple family groups and needs to switch between them safely.

Do not assume that one person is always the household administrator or that family relationships follow a single model.

## 4. Product principles

1. Shared understanding before feature quantity.
2. Clear ownership for every responsibility.
3. Consent and privacy by default.
4. Inclusive family structures.
5. Calm, accessible and low-friction interactions.
6. Reliable information and predictable behavior.

## 5. Core information architecture

Primary navigation:
- **Home:** today's priorities and upcoming activity.
- **Calendar:** shared events and attendance.
- **Medication:** the medicines of the children and elders a family looks after, reminded and confirmed.
- **Family:** members, invitations and family settings.
- **Map:** consent-based location sharing.

A family selector must be available wherever family-scoped information is shown. Clearly indicate the active family to prevent cross-family mistakes.

## 6. MVP functional requirements

### 6.1 Authentication and profile — P0
- Sign up, sign in and sign out.
- Secure session handling.
- Basic profile: display name and optional avatar.
- Account settings and language preference.
- A user can belong to multiple families.

Acceptance criteria:
- A signed-out user cannot access protected family data.
- A user can update their own profile but cannot edit another user's private account details.
- Session expiry and authentication errors are handled clearly.

### 6.2 Families and invitations — P0
- Any authenticated user can create a family.
- A family has a name and optional avatar.
- Members join through an invitation.
- Invitations have an expiry and status.
- A user can belong to multiple families.
- Family membership can be revoked or left according to role and ownership rules.

Initial roles:
- `owner`
- `admin`
- `member`
- `viewer`

Deleting a family (decided 2026-12-14):
- The owner, and only the owner, can delete the family. Everything it holds goes with it for everyone and cannot be brought back: the calendar, the medicines and what was taken, where its children and elders are, how its elders said they were, the custody, the invitations and every membership. The people keep their accounts and any other family they are in.
- The screen says what goes before asking, and asks for the family's name written out. Nothing is deleted by one tap.
- The others are told, by name of the family and of who deleted it. A child, who cannot leave a family, is taken out of it this way like everyone else.
- Not built: handing the family over to another owner, or a period in which it can be brought back.

What a family looks after (decided 2026-12-14):
- Creating a family asks «¿De quién cuidáis?»: children, older people, shared custody. Any of them, several or none. Whoever manages the family can change it later.
- It assumes nothing about who is in the family. Children and elders are still the people marked as such; the answer says what the family is for, points out when nobody of that kind is in it yet, and shared custody turns custody on.

Shared custody (decided 2026-12-14):
- The adults write down which of them has the children on each day of a cycle of one, two or four weeks, which repeats by itself. One pattern per family, for all its children.
- It is written by choosing how the family shares it, not by filling in a cycle: a week each (with the day they change), the same days every week, weekdays with one adult and weekends in turns, or another arrangement marked day by day. They all come to the same pattern underneath.
- The adults' calendar shows it: under each day of the month, a short mark in the colour of the adult who has the children, with the names next to the colours below the month, and the chosen day says it in words. A child or an elder does not see it.
- Any adult whose role writes can change it. The other adults are told, and the screen says who changed it last and when.
- Home tells the adults who has the children today.
- What there is to know about a child's medication goes to whoever has the children that day; on a day with nobody written down, to every adult.
- Location is not part of it: every adult of the family sees where a child is, on any day.

Acceptance criteria:
- Only authorized roles can invite or manage members.
- A user cannot access a family merely by knowing its ID.
- Invitations are single-use or otherwise protected against replay.
- The app clearly shows which family is active.

### 6.3 Calendar and events — P0
Events support:
- Title and optional description.
- Start and end date/time.
- Timezone-aware storage and display.
- Optional location text.
- Creator.
- Participants.
- One or more responsible people.
- Attendance response: pending, going, not going, maybe.
- Optional category/color.
- Repetition (decided 2026-12-14): on chosen days of the week, every week or every other week, until a day or with no end. Each time is an event like any other. Who is in charge each time is the adults chosen, or, where custody is shared, whoever has the children that day. People are told once about the whole of it. One time can be changed or removed on its own, or all those still to come.

Acceptance criteria:
- Authorized family members can view family events.
- Authorized users can create and edit events according to role/ownership policy.
- Participants can update their own attendance response.
- Responsibility is visible without opening multiple screens.
- Time is displayed in the user's locale and correct timezone.

### 6.4 Medication — P0
Decided on 2026-12-14; it replaces tasks.

Medication supports:
- A medicine for a child or an elder of the family: name, how much each time, the times of day, the days of the week, and until which day it is taken or no end date.
- One moment for everything a person takes at the same time, announced once and shown together.
- A reminder at that time: to the elder on their own phone; for a child, to the adults, who give it.
- One answer, "taken" or "not taken": the elder's own, or an adult's for a child.
- "It has run out", said by an elder of their own medicine or by an adult.
- A notice to the adults when a dose was not taken, when nobody confirmed it within the hour, and when a medicine has run out.
- On a person's profile, an adult sees what was taken today, what is still to come and what the person takes.
- A reminder to buy what has run out, once a day until someone says there is some again: to the elder for their own medicines, to the adults for a child's. The adults always see what an elder has run out of.
- "I have it now", said by the elder who bought it or by an adult; the adults are told.

Acceptance criteria:
- Only the adults of the family write medicines; only they and the person who takes them can read them.
- Two medicines due at the same time never produce two reminders or two questions.
- What an adult needs to act on (not taken, not confirmed, run out) is visible on Home without opening anything.
- The app says plainly that it reminds and does not advise.
- Empty, due, taken, not taken and run-out states are designed.
- Empty, overdue and completed states are designed.

### 6.5 Location sharing — P0, carefully scoped
Location sharing is optional and must be explicitly enabled by the person sharing their location.

Requirements:
- Clear explanation before enabling.
- Sharing scope: selected family space or authorized family members.
- Expiration duration.
- Visible sharing status.
- Easy stop/revoke action.
- No location history by default.
- Handle denied permissions, unavailable GPS and stale updates.

Acceptance criteria:
- No location is shared before explicit opt-in.
- Revocation stops future sharing.
- Expired shares are no longer readable.
- Only authorized members can read an active share.
- The UI displays freshness, not just a marker.

### 6.6 Notifications — P0 foundation
- In-app notification model for relevant events and task changes.
- User preferences.
- Avoid unnecessary notification volume.
- Push notifications can be added after the in-app foundation is reliable.

### 6.7 Internationalization — P0
- Spanish, Catalan and English.
- Locale-aware dates and times.
- No hardcoded user-facing strings.

## 7. Home screen requirements

The home screen should answer:
1. What is happening today?
2. What needs my attention?
3. What am I responsible for?

Suggested sections:
- Greeting and active family.
- Today's events.
- Medication due today for the people I look after, or for me.
- Pending attendance confirmations.
- Upcoming events.
- Small, relevant family activity summary.

Prioritize actionable information. Avoid turning the home screen into a dense analytics dashboard.

## 8. Freemium

The product is intended to be freemium. Exact plan limits, entitlements, prices and billing rules are **not yet defined**.

Do not invent:
- Member limits.
- Family limits.
- Event/task limits.
- Premium-only features.
- Pricing or trial periods.

Build the domain so entitlements can be introduced later without scattering paywall logic across the UI.

## 9. Out of scope

Unless separately approved:
- Full chat or social feed.
- Video calls.
- Continuous background tracking.
- Location history.
- Medical record storage or clinical advice.
- AI assistant.
- Payment processing and subscription billing.
- Public family discovery.

## 10. Product quality metrics to consider

- Successful family creation and invitation acceptance.
- Weekly active families.
- Events created and attendance confirmations.
- Medicines written down and doses confirmed.
- Time to complete common actions.
- Notification opt-out and complaint rates.
- Location-sharing opt-in and revocation rates.
- Crash-free sessions and sync reliability.

These are proposed measurement areas, not targets. Define targets only after baseline data exists.
