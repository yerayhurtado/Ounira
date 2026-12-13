# Ounira

Closer to what matters. A private family coordination app for iOS and Android.

Product, architecture, database, design and security decisions live in [`docs/`](docs/).
Working conventions for Claude Code are in [`CLAUDE.md`](CLAUDE.md).

## Status

Phase 1 of [`docs/ROADMAP.md`](docs/ROADMAP.md): accounts and family spaces.

Built: email and password sign-up and sign-in, password reset by emailed code, profile
and language, creating families, belonging to several and switching between them,
roles and member management, and invitations by shared code.

Not built yet: calendar, tasks, location sharing, notifications, email confirmation on
sign-up, Apple and Google sign-in, ownership transfer, family deletion, avatars and
account deletion.

Checked so far in the browser preview against a local Supabase, and by building the iOS
and Android bundles. Not yet run on a phone or simulator.

## Requirements

- Node.js 22.13 or later (an even-numbered LTS release such as 24 or 26) and npm.
- The Expo Go app on a phone, or Xcode / Android Studio for a simulator. Expo Go runs
  everything except location with the app closed: that needs a build (see below).
- Docker, only for running Supabase locally.

## Getting started

```bash
npm install
npm start
```

Scan the QR code with the phone camera (iOS) or from Expo Go (Android). The phone and the
computer must be on the same network.

## A build for a real phone

Location with the app closed does not exist in Expo Go. It needs a build of Ounira
itself, made in Expo's cloud with EAS (`eas.json`), so no Xcode or Android Studio is
needed on the computer. Two kinds are set up:

- `preview`: the app as a person would have it, with its code inside. This is the one to
  test location in the background with, because it runs with no computer nearby.
- `development`: the app without its code, which it loads from `npm start` on the
  computer. For everyday work on things Expo Go cannot run.

Once, with an Expo account:

```bash
npx eas-cli@latest login
npx eas-cli@latest init                                  # links the project to the account
npx eas-cli@latest env:push preview --path .env          # the public Supabase values, for the build
npx eas-cli@latest env:push development --path .env
```

Then, for each build:

```bash
npx eas-cli@latest build --profile preview --platform android   # an .apk to install from a link
npx eas-cli@latest device:create                                # iPhone only: register the phone first
npx eas-cli@latest build --profile preview --platform ios       # needs an Apple Developer account
```

The first build asks for the app's identifier (`ios.bundleIdentifier`, `android.package`)
and writes it to `app.json`. An Android build shows the map only once a Google Maps key
is set in `app.json` (`android.config.googleMaps.apiKey`); without one the map's place
says so and the rest of the Location tab works.

Notifications on the phone (push) also need a build, plus, once:

- `eas init` (above), which gives the project the id the push address is made from.
- Android: a Firebase project, its `google-services.json` set in `app.json`
  (`android.googleServicesFile`) and its service account key uploaded with
  `npx eas-cli@latest credentials`.
- iOS: an Apple Developer account (paid). A free Apple account cannot sign an app that
  receives push notifications.

Without any of that the app works the same and shows news on the bell.

## Scripts

| Script                 | What it does                                                                       |
| ---------------------- | ---------------------------------------------------------------------------------- |
| `npm start`            | Starts the Expo dev server.                                                        |
| `npm run check`        | Type check, lint, format check and tests. Run before committing.                   |
| `npm run typecheck`    | TypeScript in strict mode.                                                         |
| `npm run lint`         | ESLint. Fails on literal text in JSX.                                              |
| `npm run format`       | Formats the code with Prettier.                                                    |
| `npm test`             | Jest unit and component tests.                                                     |
| `npm run db:start`     | Starts the local Supabase stack (first run downloads several GB of Docker images). |
| `npm run db:stop`      | Stops the local Supabase stack.                                                    |
| `npm run db:migration` | Creates a migration: `npm run db:migration -- name`.                               |
| `npm run db:reset`     | Rebuilds the local database from all migrations.                                   |
| `npm run db:test`      | Runs the database tests in `supabase/tests/`.                                      |

## Structure

```text
app/                 Routes (Expo Router). Keep these files thin.
src/
  components/ui/     Reusable primitives: AppText, Button, TextField.
  components/layout/ Page frames such as Screen.
  features/          One folder per feature: screens, domain logic, data access.
  lib/i18n/          Translation setup and the es, ca and en locale files.
  theme/             Design tokens: colors, spacing, radii, typography.
supabase/            Local Supabase config. Migrations and database tests go here.
assets/brand/        Official logo files, once supplied.
```

## Conventions

- No user-facing text in components. Add a key to all three files in
  `src/lib/i18n/locales/`; a test fails if they drift apart and keys are type-checked.
- No raw colors, sizes or fonts in components. Use the tokens from `@/theme`.
- Schema changes go through versioned migrations. Never edit one that has been applied
  to a shared environment.

## Environment

Copy `.env.example` to `.env` when the Supabase project exists. Only public client
configuration belongs there. The service-role key must never reach the client.
