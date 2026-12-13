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

Status: built and verified in the browser against the local database, except event filtering, which has not been started. Not yet tried on a phone. Recurring events remain P1.

## Phase 3 — Tasks

- Create and edit tasks.
- Assign one or more members.
- Due dates and priority.
- Completion and status changes.
- My tasks and family tasks views.

**Exit criteria:** responsibilities are visible, assignable and reliably synchronized.

## Phase 4 — Location sharing

- Permission education and explicit opt-in.
- Start and stop sharing.
- Expiration.
- Latest-location update.
- Family-scoped access controls.
- Stale/denied/unavailable states.
- Privacy and RLS tests.

**Exit criteria:** location is never shared without consent, expires correctly and is inaccessible to unauthorized users.

## Phase 5 — Notifications and refinement

- In-app notification generation.
- Read/unread state.
- User notification preferences.
- Push notification groundwork and implementation if approved.
- Accessibility review.
- Performance and reliability pass.
- Analytics events with privacy review.

**Exit criteria:** notifications are relevant, controllable and do not expose private content to unauthorized users.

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
- Recurring events/tasks.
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
