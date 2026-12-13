# Supabase

Database migrations, database tests and auth settings for Ounira.

- `migrations/`: schema changes, applied in order. Never edit one that has been pushed.
- `tests/database/`: pgTAP tests. They cover row-level security, the role matrix and
  invitations with several people across unrelated families.
- `templates/`: email templates used by Supabase Auth.
- `config.jsonc`: settings for the local stack.

## Local

Needs Docker.

```bash
npm run db:start   # start the local stack
npm run db:reset   # rebuild the database from the migrations
npm run db:test    # run the database tests
npm run db:types   # regenerate src/lib/supabase/database.types.ts
npm run db:stop
```

Emails sent locally (password reset codes) are not delivered. Read them at
http://127.0.0.1:54324.

## Hosted project

The hosted project is not changed by anything in this repository until you push to it:

```bash
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db push --remote --dry-run   # lists what would be applied
npx supabase db push --remote
```

Without `--remote`, `db push` targets the local stack.

`config.jsonc` applies to the local stack only. Set these by hand in the dashboard:

1. **Authentication → Emails → Reset password.** Paste the contents of
   `templates/recovery.html` as the message body. The app asks for the 6-digit code
   (`{{ .Token }}`), so with the default template, which only contains a link,
   password reset cannot be completed.

   Projects on the Free Plan created after 3 June 2026 can only edit email templates
   once a custom SMTP server is configured (**Authentication → Emails → SMTP
   Settings**). That does not require a paid Supabase plan: any email service with
   SMTP works, several of them with a free tier. It is needed before launch anyway,
   because the built-in sender only delivers to members of the Supabase organization
   and allows a couple of emails per hour. Until it is set up, password reset works
   on the local stack only.

2. **Authentication → Sign In / Providers → Email.** Minimum password length 8, to
   match the app. Email OTP length 6.
3. During development only: turn off **Confirm email**. The app does not have an
   email confirmation step yet, so with it on, new accounts cannot sign in until the
   link in the confirmation email is opened.

Never put the secret or `service_role` key in this repository or in the app. The app
needs only the project URL and the publishable key, in `.env`.
