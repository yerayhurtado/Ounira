# Ounira — Application Architecture

## 1. Goals

Build a maintainable iOS and Android app with secure multi-family data access, a consistent design system and clear separation between presentation and business logic.

## 2. Proposed stack

- React Native
- Expo (SDK 58)
- TypeScript with strict mode
- Expo Router
- Supabase Auth and PostgreSQL
- Supabase RLS
- i18n: i18next and react-i18next, with expo-localization for device language detection
- A form validation library only if it materially improves consistency
- Testing: Jest (jest-expo) and React Native Testing Library
- Linting and formatting: ESLint (eslint-config-expo) and Prettier
- Supabase CLI as a dev dependency, for local development and migrations

Check the existing repository and current Expo SDK before adding or upgrading packages. Do not blindly install a package because it appears in this document.

## 3. Suggested structure

```text
app/
  _layout.tsx
  index.tsx
  (auth)/
  (onboarding)/
  (tabs)/
    _layout.tsx
    index.tsx
    calendar.tsx
    location.tsx
    family.tsx
    map.tsx
src/
  components/
    ui/
    layout/
  features/
    auth/
    families/
    calendar/
    medication/
    location/
    notifications/
    profile/
  lib/
    supabase/
    i18n/
    validation/
  hooks/
  services/
  types/
  theme/
  utils/
supabase/
  migrations/
  tests/
assets/
  brand/
docs/
.claude/
```

Adapt this structure to the repository if a sound structure already exists. Do not reorganize everything without a concrete reason.

Directories are created when the first file that belongs in them is written, so not all of them exist yet. Files use kebab-case names, and tests sit next to the code they cover as `*.test.ts(x)`.

## 4. Architectural boundaries

### Presentation
Screens and components render state and dispatch user intent. They should not contain raw database queries or authorization logic.

### Feature/domain
Feature modules own domain-specific types, validation and use cases. Keep business rules explicit and testable.

### Data access
Repositories/services encapsulate Supabase queries and map database records to domain models. Avoid duplicating query definitions across screens.

### Platform integrations
Location, notifications and permissions should be isolated behind small adapters so platform behavior can be tested and replaced.

## 5. Navigation and session flow

- Public routes: sign-in, sign-up and password recovery as required.
- Authenticated onboarding: profile setup and family creation/joining.
- Main tabs: Home, Calendar, Location, Family. Medication is a section of Home with its own screens, not a tab.
  - As built: the bar shows Home, Calendar, Location and Family around a middle button that opens the add menu. Home (a panel of today, what waits for the person and the coming days, worked out in `src/features/home/dashboard.ts`), Calendar, Location and Family are real. Location (`src/features/location`) shows an adult where the family's children and elders are, and shows a child or an elder their own sharing; the phone's location service is reached only through `src/lib/location/device-location.ts`, and what the app does with a position delivered while it is closed is declared in the entry file `index.js`, before the router (its camera and photo library only through `src/lib/media/photo.ts`, and its notifications only through `src/lib/notifications/device-push.ts`), and the background task is declared in `src/features/location/background-task.ts`, imported once by the root layout. Events open on their own screens above the tabs (`event/new`, `event/[eventId]`, `event/[eventId]/edit`). The calendar feature lives in `src/features/events`: calendar arithmetic and the form's rules are plain functions with their own tests (`calendar-dates.ts`, `event-form-model.ts`), separate from the screens. The map (`family-map.tsx`, `react-native-maps`) is the phone's own: Apple Maps on iOS, Google Maps on Android. It is one component with a web stand-in (`family-map.web.tsx`), because the web build has no map; the Location tab shows it as a preview and `/location-map` shows it full screen. Directions still open in the phone's maps app. An elder's profile draws everything larger through one app-wide scale (`src/theme/display-scale.ts`). The elders' daily check-in lives in `src/features/check-in`: which answer still counts as today's is a plain function with its own tests (`check-in-model.ts`), Home shows the elder's card and the adults' list, and the account screen holds the line that turns it off. Medication lives in `src/features/medication` and opens on its own screens above the tabs (`medication`, `medication/new`, `medication/[medicationId]`): how an intake reads at a given moment, what is worth saying about a person and what makes a medicine valid are plain functions with their own tests (`medication-model.ts`); the reminders themselves are sent by the database on a schedule, and an elder's phone also sets its own for the coming three days (`medication-reminders.tsx`, which draws nothing and is mounted once by the signed-in layout; which doses are worth setting is a plain function, `medication-reminders-model.ts`). An event that repeats is written through the same form as any other (`event-repeat-card.tsx`, rules in `event-repeat-model.ts`) and changed as a whole on `event/series/[seriesId]`; the database lays its times out as events, so the calendar needs to know nothing about repetition. What a family looks after is asked by `care-choices.tsx`, when the family is created and on `/family-care`. Custody lives in `src/features/custody` and opens on `/custody`: who has the children on a day, and how each usual way of sharing becomes a pattern and is recognised again when it is opened, are plain functions with their own tests (`custody-model.ts`), the same arithmetic the database uses to route a child's medication news. See `docs/DESIGN_SYSTEM.md`, section 8.
- Family context must be explicit and consistently available.
- Protected routes must wait for session resolution before rendering private content.
- Handle deep links for invitations securely.

Do not treat hiding a screen or button as authorization. Backend RLS remains authoritative.

## 6. State management

Use local component state for local UI concerns. Use a shared state mechanism only for genuinely cross-screen state such as:
- Authenticated session/profile.
- Active family selection.
- User preferences.

Server state should have a clear caching, invalidation and error strategy. Avoid duplicating server data into unrelated global state.

## 7. Data and offline behavior

The first version should prioritize reliable online behavior and clear network error states. Do not imply offline writes are synchronized unless an explicit queue/conflict strategy has been implemented.

Show:
- Loading state.
- Empty state.
- Error/retry state.
- Stale data state where relevant.
- Permission-denied state.

## 8. Forms and validation

- Validate required fields and date ranges.
- Trim user-entered strings.
- Enforce domain rules in trusted layers, not only in the UI.
- Provide field-level, accessible error messages.
- Prevent accidental duplicate submissions.

## 9. Testing strategy

Prioritize tests for:
- Family membership and switching.
- Role-based actions.
- Invitation acceptance, expiry and replay protection.
- Event participant membership.
- Task assignment membership.
- Location consent, expiry and revocation.
- Locale and timezone handling.
- Critical navigation and authentication states.

Use database/RLS tests with multiple test users and families. A single-user happy-path test is insufficient for a multi-tenant product.

## 10. Environment configuration

- Use environment variables for public client configuration.
- Never bundle service-role secrets.
- Keep `.env` files out of version control.
- Provide an `.env.example` with placeholder values only.
- Document Supabase project setup and migrations.

## 11. Implementation approach

Build vertical slices:
1. App shell, theme, i18n and auth.
2. Family creation, invitations and membership.
3. Calendar and attendance.
4. Medication.
5. Consent-based location.
6. Notifications and polish.

Each slice should include UI, data access, authorization, error states and tests before moving on.
