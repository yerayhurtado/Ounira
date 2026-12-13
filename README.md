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
- The Expo Go app on a phone, or Xcode / Android Studio for a simulator.
- Docker, only for running Supabase locally.

## Getting started

```bash
npm install
npm start
```

Scan the QR code with the phone camera (iOS) or from Expo Go (Android). The phone and the
computer must be on the same network.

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
