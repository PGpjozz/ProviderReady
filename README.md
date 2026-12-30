# ProviderReady

Compliance software for small QCTO-accredited training providers: enrolment files, registers, results, workplace logbooks and the monitoring file.

## Run it on your computer

1. `npm install`
2. Create an empty PostgreSQL database and a `.env` file:
   - `DATABASE_URL` and `DATABASE_URL_UNPOOLED`: the database owner's address
   - `BETTER_AUTH_SECRET`: a long random text
   - `CRON_SECRET`: another long random text
   - `APP_URL`: `http://localhost:3000`
3. `node --env-file=.env scripts/migrate.mjs`
4. `npm run dev`

## Tests

- `npm test` checks the QCTO rules, deadlines and spreadsheet reading.
- `node tests/browser.mjs` walks through every workflow in Chrome. Use it only on a local copy with an empty test database.
- `node tests/sample.mjs` opens the sample academy, checks every screen and deletes it. Local copy only.

## How providers are kept apart

The app signs in to PostgreSQL as `providerready_app`, which cannot bypass row-level security. Every query runs inside `tenant()` in `server/db.ts`, which sets the provider for that transaction. Changing `BETTER_AUTH_SECRET` also changes this role's password, so deploy again after you change it.

## Deployment

Vercel runs `vercel-build`, which updates the database (production only) and builds the app. Optional: set `RESEND_API_KEY` and `EMAIL_FROM` to turn on password resets, emailed invitations and deadline reminders.

The QCTO checks follow the data load specification effective June 2022 (`core/qcto.ts`). Check for a newer version before relying on them.
