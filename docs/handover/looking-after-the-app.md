# Looking after the app

## Looking after the iPads

- Put the app on the home screen of every iPad.
- Open the app with signal at least every 2 weeks.
- Before you reset or give away an iPad, check every record says **Synced**.

## Adding a new person

1. Log in as an Administrator.
2. Tap your name, then **Manage users**.
3. Add the person.
4. Give them a password. They can choose their own next time.

## Someone forgot their password

1. Go to **Manage users**.
2. Tap the person.
3. Give them a new password.

## Someone leaves

1. Go to **Manage users**.
2. Turn their account off.

Their old records stay.

## Adding a new kind of record (Supervisors and Administrators)

1. Tap **New Observation**.
2. Tap **+ Create category**.
3. Add your questions.

## Checking records (Supervisors)

1. Tap your picture, then **Review flagged observations**.
2. Tap each one and look at the two versions side by side.
3. Fix or delete the record if needed.
4. Tap **Mark as resolved**.

The [Supervisor and Administrator guide](supervisor-and-admin-guide.md) has more.

## If something goes wrong

Call your IT helper. Do not delete the app from the iPad. Records that say **Pending** would be lost.

---

### For your IT helper

**Services used**

| Service | Used for |
| --- | --- |
| UNSW GitLab | Code, tests and the nightly backup. It does not put the app live. That is done by hand on Vercel |
| Vercel | Hosting the app and API. Needs the `DATABASE_URL` variable (transaction pooler, port 6543) |
| Supabase `ranger-field-data` | Database |

**Run it locally** (Node 24): `npm install`, `cp .env.example .env`, `npm run dev:api`, `npm run dev`. To run the tests: `npm test`.

**Run it with Docker:** this needs Docker and nothing else. Run `docker compose up --build`, then open http://localhost:3000. It starts the app with its own empty database, makes the tables, and adds sample records and three demo accounts. The logins are in the [README, Running with Docker](../../README.md#running-with-docker). It never touches the real database, so it is a safe place to try a change. To wipe it and start again: `docker compose down -v`.

Two things to know about the Docker setup:

- The demo accounts have passwords that are written in the code. Only use `docker compose` for testing. Never put it on the internet as it is.
- Photos do not upload, because the photo files are kept in Supabase Storage and Docker is not connected to it.

**Check it is up:** `/api/health` should return `{"status":"ok"}`, and `/api/health/db` should return `{"database":"ok"}`.

**First administrator:** run `npm run user:create`. Do not add users in the Supabase table editor.

**Schema changes:** edit `server/db/schema.ts`, then run `npm run db:generate` and then `npm run db:migrate`. Never edit an applied migration. For changes on the device, add a new version in `src/helper/offlineDb.ts`.

**Backups:** these are built but need switching on. Add `MIGRATION_DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` as masked, protected CI variables. Then add a pipeline schedule (`0 2 * * *`, Sydney, `main`). Do one test restore. Backups hold password hashes, so keep them private. Full steps: [README, Backups and restore](../../README.md#backups-and-restore).
