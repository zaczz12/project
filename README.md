# Ngarrangarra-li Walaaybaa Rangers: Field Data Collection

COMP3900 capstone project (3900-W18D-APPLE).

An offline-first web app for the Ngarrangarra-li Walaaybaa Ranger team (Dharriwaa Elders Group, Walgett) to record field observations on iPads instead of on paper. Observations are saved on the device first and synced to a central database once the device has a connection again.

## Installation

There are two ways to run the app without setting up a development environment: the live website, or Docker on your own computer. To work on the code instead, see Getting started below.

### Live website

Nothing needs to be installed. The current version is at https://ranger-field-data.vercel.app. It runs on the team's shared database, which only has sample data in it.

| Username | Password | Role |
| --- | --- | --- |
| `admin1` | `COMP3900` | Administrator |

An administrator can open every page. To see the app as a ranger or a supervisor, open the profile menu at the top right, choose **Manage users** and add a staff member with that role. Untick "Ask them to choose their own password when they next log in", then log out and log in as the new account.

### Running with Docker

This runs the whole app in containers with its own database, so it needs Docker and nothing else: no Node, no `.env` and no Supabase access.

You need:

- Docker Desktop, or Docker Engine with the Compose plugin. Check with `docker compose version`.
- An internet connection for the first build, which downloads the base images and the npm packages.
- Port 3000 free.

Start Docker Desktop, then run this in the project folder (the one with `docker-compose.yml`):

```bash
docker compose up --build
```

Wait for `App running at http://localhost:3000` in the output, then open http://localhost:3000. The first build takes a few minutes and later starts are much quicker. The first start creates the tables, three demo accounts and the sample data:

| Username | Password | Role |
| --- | --- | --- |
| `admin1` | `turtle nest site` | Administrator |
| `supervisor1` | `emu creek camp` | Supervisor |
| `carlson` | `brolga river` | Ranger |

The passwords include the spaces. They are not the same as the live website, and `COMP3900` only works there.

Quick checks:

- http://localhost:3000/api/health should return `{"status":"ok"}`
- http://localhost:3000/api/health/db should return `{"database":"ok"}`

Stopping and starting again:

```bash
docker compose down      # stops the containers, the database is kept
docker compose up        # starts again with the same data
docker compose down -v   # stops the containers and deletes the database
```

What it starts:

- `db`: Postgres 17, with its data in the `db-data` volume so it is still there after a restart.
- `app`: the API and the built frontend on one port, from `server/serve.ts`. On every start it applies any new migrations and loads the sample data, which is safe to repeat.

Photos do not work in this setup. The image files are kept in Supabase Storage, which the containers are not connected to, so attaching a photo saves it on the device and the upload waits. Everything else works. Use the live website to try photo upload.

`docker compose` never touches the shared Supabase database. The database addresses are written into `docker-compose.yml` and your `.env` is not copied into the image.

If something goes wrong:

- "Cannot connect to the Docker daemon": Docker Desktop is not running. Start it and run the command again.
- "port is already allocated": something else is using port 3000. Stop it, or change `"3000:3000"` to `"3001:3000"` in `docker-compose.yml` and open http://localhost:3001 instead.
- The browser shows an old page or a different app: it has kept files from another project on the same port. Open a private window, or clear the site data for `localhost:3000`.

To run the image against Supabase instead (for example to host the app somewhere other than Vercel), build it and pass the real settings in. No migrations or sample data are applied this way:

```bash
docker build -t ranger-field-data .
docker run --env-file .env -p 3000:3000 ranger-field-data
```

### Running the tests

The automated tests run outside Docker. They need Node.js 24 (24.15 or newer) and no database:

```bash
npm install
npm test
```

## Getting started

This is the setup for working on the code. To just run the app, see Installation above.

### What you need

- Node.js 24 (24.15 or newer). Check with `node -v`. Node 22.22.2 or newer also works, but older versions will fail when running tests.
- Git, and access to this repository on the UNSW GitLab.
- Access to the team's Supabase project, for testing anything that uses the database (see below).

Every package the project uses is listed in `package.json` and is installed by `npm install`, so you do not need to install anything globally. You do not need a Vercel account, since deployments are handled separately (see Deployment below).

You do need access to the team's Supabase project to test anything that reads or writes data, such as logging in or saving observations against the real database. See Environment variables below for how to get access. The frontend on its own, `/api/health`, and the automated tests (`npm test`) all work without it.

### Setup

```bash
git clone https://gitlab.cse.unsw.edu.au/coursework/comp3900/26t3/capstone-projects/3900-w18d-apple/project.git
cd project
npm install
cp .env.example .env
```

### Environment variables

Secrets are kept in a `.env` file in the project root. It is gitignored and must never be committed. `.env.example` lists every variable the project needs, with placeholder values.

| Variable | What it is |
| --- | --- |
| `DATABASE_URL` | Supabase transaction pooler connection string (port 6543) |
| `MIGRATION_DATABASE_URL` | Supabase session pooler connection string (port 5432). Only needed by whoever applies migrations |

**Getting the values:** ask Aarush to invite you to the team's Supabase organisation (3900-Proj). Once you have accepted, open the `ranger-field-data` project, click **Connect**, and copy the connection string you need:

- `DATABASE_URL`: Method **Transaction pooler** (port 6543)
- `MIGRATION_DATABASE_URL`: Method **Session pooler** (port 5432). Only needed if you are applying migrations.

Replace `[YOUR-PASSWORD]` (including the square brackets) with the database password, which Aarush will share with you privately. Never commit `.env` or paste these values into the README, GitLab, or the group chat.

There is only one database and the whole team shares it, so only use sample data, and do not run `npm run db:migrate` yourself. Aarush applies migrations after schema changes are merged.

`npm run dev:api` loads `.env` automatically. Without it the API still starts, but any route that uses the database returns an error. Tests and CI never need it.

### Running locally

```bash
npm run dev:api   # API on http://localhost:3000/api
npm run dev       # app on http://localhost:5173
```

Run the API and the app in two separate terminals. While developing, Vite forwards any request starting with `/api` to the local API, so the frontend can always call `/api/...` the same way it will in production.

Other scripts:

```bash
npm run build     # type checks the frontend and backend, then builds the app into dist/
npm run lint      # ESLint
npm test          # runs all tests once
npm run test:coverage  # runs the tests with a coverage report and minimum coverage (this is what CI runs)
npm run test:watch  # reruns tests when files change
npm run db:generate # creates a migration from changes to server/db/schema.ts
npm run db:migrate  # applies migrations to the database (see Database below)
npm run db:seed     # loads the sample data in server/db/seed-data.ts (see Seed data below)
```

Quick checks:

- http://localhost:3000/api/health should return `{"status":"ok"}` (API is running)
- http://localhost:3000/api/health/db should return `{"database":"ok"}` (API can reach the database, needs `.env`)

## Project structure

```
src/          React frontend
server/       Backend code
  app.ts      Builds the Hono app and mounts the routes, all under /api
  dev.ts      Starts the API locally on port 3000 (development only)
  serve.ts    Serves the API and the built frontend together. Used by the Docker image
  errors.ts     Errors thrown by services, and the handler that turns them into JSON responses
  controllers/  HTTP routes: read the request, call a service, send the response
  services/     Business rules (e.g. login and sessions), no HTTP or SQL
  repositories/ Database queries. *.fake.ts files are in-memory versions for tests
  middleware/   Code that runs before routes, e.g. requireAuth and requireRole
  lib/          Small helpers (password hashing, session tokens and cookies)
  reference/    Lists for the observation form: categories, sites and staff
  observations/
    routes.ts      Controller: the /api/observations routes
    validation.ts  Request body checks and the rules for a complete observation
    service.ts     Business rules (drafts, ownership, editing, deleting)
    repository.ts  Database queries, behind an interface so the service can be tested without a database
  reviews/      Sync conflicts and possible duplicates for supervisors to look at
  users/        The /api/users routes for administrators, laid out the same way as observations/
  db/
    client.ts   Database connection (Drizzle + postgres.js)
    schema.ts   All tables, defined in TypeScript
    migrations/ SQL generated from schema.ts, applied in order
api/
  index.ts    Vercel entry point, just exports the app from server/app.ts
public/       Static files served as is
docker/       Start up script for the Docker image, and setup for its Postgres
```

Backend files import each other with a `.js` extension (for example `import app from './app.js'`) even though the files are `.ts`. This is how Node handles ES modules and it is needed for the code to run on Vercel.

## API

All routes are under `/api`. Request and response bodies are JSON. The routes below need a login (see Authentication); requests without a session get a 401.

### Lists for the observation form

| Method | Path | What it does |
| --- | --- | --- |
| `GET` | `/categories` | Activity categories that are not archived, each with its latest `categoryVersionId` and field definitions. Save new observations with that version |
| `GET` | `/sites` | Active named monitoring sites |
| `GET` | `/staff` | Active staff accounts for choosing staff present (ID, display name and role only) |
| `GET` | `/species` | Active species for species fields, including ones that still need review |
| `POST` | `/species` | Adds a species `{ commonName, group, scientificName?, gamilaraayYuwaalaraayName? }`. Anyone can do this, from the observation form or offline sync. Returns 201, or 200 with the existing species if the name is already in that group |

These will be cached on the device for offline use in W18DAPPLE-28.

### Managing species and sites (W18DAPPLE-22)

Administrators only (403 `not_permitted` for other roles). Administrators use the **Manage species** and **Manage sites** pages (`/species` and `/sites`, in the profile menu).

| Method | Path | What it does |
| --- | --- | --- |
| `GET` | `/species/all` | Every species, including archived ones, with `isActive`, `needsReview` and who added it (`createdByName`) |
| `PATCH` | `/species/:id` | Changes `commonName`, `group`, `scientificName`, `gamilaraayYuwaalaraayName` or `isActive`. Send `needsReview: false` to approve a species. Only the fields sent are changed |
| `GET` | `/sites/all` | Every monitoring site, including archived ones |
| `POST` | `/sites` | Adds a site `{ name, description?, latitude?, longitude? }`. Returns 201 |
| `PATCH` | `/sites/:id` | Changes `name`, `description`, `latitude`, `longitude` or `isActive`. Coordinates are sent together: both or neither |

**Species added by Rangers.** Rangers can still add a species they cannot find, from the observation form or when an observation typed in offline syncs, so field work is never blocked. It can be used straight away, but unless an administrator added it, it is saved with `needsReview: true`. It is listed under **Needs review** on the Manage species page, where an administrator can fix the name or group, approve it, or archive it. Only administrators can edit species.

Species and sites are archived (`isActive: false`) rather than deleted, since old observations still refer to them. Archived ones are left out of `/species` and `/sites`, so they are no longer offered on the form.

**Species directory.** Supervisors and administrators can open the **Species directory** page (`/species/directory`, on the home page and in the profile menu) to see every species with how often it has been recorded.

| Method | Path | What it does |
| --- | --- | --- |
| `GET` | `/dashboard/species` | Every species, including archived ones, in name order. Each has `observations`: the number of complete observations it has been recorded in, over all time and by everyone. Drafts and deleted observations are not counted, and an observation that lists a species twice counts once. Rangers get 403 |

| Code | Status | When |
| --- | --- | --- |
| `name_taken` | 409 | Another species in the same group, or another site, already has that name (ignoring case) |
| `not_found` | 404 | The species or site does not exist |

### Observations

| Method | Path | What it does |
| --- | --- | --- |
| `GET` | `/observations` | The observations the user can see (see Roles), most recently edited first. `?status=draft` or `?status=complete` filters them |
| `GET` | `/observations/:id` | One observation, with everything recorded for it |
| `POST` | `/observations` | Saves a new observation (draft or complete). Returns 201, or 200 if this ID was already uploaded |
| `PATCH` | `/observations/:id` | Edits an observation. Only the fields sent are changed. Also used to finish a draft. Send `baseVersion` to detect sync conflicts (see below) |
| `GET` | `/observations/:id/history` | Every saved version of the observation, oldest first. Supervisors and administrators only |
| `DELETE` | `/observations/:id` | Deletes an observation (soft delete). Returns 204 |

The observation's `id`, `createdAt` and `updatedAt` come from the device, since observations are created offline. Times must include a timezone, e.g. `2026-10-09T09:30:00+11:00`.

A draft can be saved with nothing filled in. Saving with `"status": "complete"` (or changing a draft to complete) needs an activity category (`categoryId` and `categoryVersionId`), `observedAt`, at least one ID in `staffIds`, and either a `siteId` or a typed `locationName`. Otherwise the response is 400 with the missing fields in `details.missing`. A complete observation cannot be turned back into a draft.

Rangers can only view, edit and delete observations they created (403 otherwise). Supervisors and administrators can view, edit and delete everyone's. Deleted observations return 404.

Errors use the same format as the auth routes: `{ "error": "<code>", "message": "<text>" }`, sometimes with a `details` field. Check `error` in code; `message` can be shown to the user as is.

| Code | Status | When |
| --- | --- | --- |
| `invalid_json` | 400 | The body is not JSON |
| `invalid_request` | 400 | A field or query value is not valid. `details` lists the problems |
| `missing_required_fields` | 400 | A complete observation is missing fields. `details.missing` lists them |
| `complete_to_draft` | 400 | Trying to change a complete observation back to a draft |
| `invalid_category` | 400 | `categoryId` was sent without `categoryVersionId`, or the other way round |
| `unknown_category` | 400 | The category or version does not exist |
| `unknown_site` | 400 | The site does not exist or has been archived |
| `unknown_staff` | 400 | Some staff are not active users. `details.staffIds` lists them |
| `not_permitted` | 403 | The observation belongs to someone else |
| `not_found` | 404 | The observation does not exist or was deleted |
| `duplicate_id` | 409 | Another user's observation already has this ID |
| `version_changed` | 409 | Someone else saved the observation at the same moment. Send the edit again |

### Sync conflicts, history and review (W18DAPPLE-24)

**Sending an edit from the device.** Include `baseVersion`: the `version` the device's copy had when the user started editing (the `version` from the last time it was downloaded or uploaded). Without it the edit is saved as is, which is fine for edits made online straight after opening the observation.

If the observation is still at `baseVersion`, the edit is saved normally. If it has been saved since (for example edited offline on one iPad and online on another), it is a **conflict**:

- The edit with the later `updatedAt` becomes the current version. A tie keeps the one already saved.
- The other edit is kept in the history, and the observation is flagged for a supervisor.
- The response is still 200, with the current observation plus a `conflict` object:

```json
{
  "id": "…", "notes": "Edited online", "version": 2,
  "conflict": {
    "kept": "theirs",
    "reviewFlagId": "…",
    "message": "The Bird Survey observation at Bird Survey Site 1 on 9 Oct 2026 was changed by someone else after you edited it, so their changes were kept. Your version is saved in its history for a supervisor to review."
  }
}
```

`kept` is `"yours"` or `"theirs"`. Either way the device should replace its copy with the observation in the response and mark it Synced, since nothing is lost. `message` can be shown to the user as is. A 409 `version_changed` means two uploads arrived at the same moment; the edit was not saved and can be retried.

**History.** Every create, edit and delete adds a row to `observation_history` with a copy of the observation, who made the change, the device's time (`changedAt`), the server's time (`recordedAt`) and the version number. Edits that lost a conflict are added with `action: "conflict_copy"` and the version they were based on. History is read only: there are no routes to change it, and a database trigger rejects any `UPDATE`, `DELETE` or `TRUNCATE` on the table. Observations are only ever soft deleted, so their history is never removed. Observations saved before this was added only have history from their next change.

**Possible duplicates.** When a complete observation is saved with the same category, location (site, or typed location name ignoring case), day (Walgett time) and creator as another complete observation, it is flagged as a possible duplicate. Both are kept. A pair is only flagged once, even if one of them is edited later.

**Review list.** Supervisors and administrators only (403 for Rangers):

| Method | Path | What it does |
| --- | --- | --- |
| `GET` | `/reviews` | Open flags, newest first. Each has `reason` (`sync_conflict` or `possible_duplicate`), the `observation` it is about, `historyId` (the version that was not kept) or `duplicateOfId` (the observation it looks like) |
| `GET` | `/reviews/:id` | One flag with both sides in full: `observation` (as it is now, the kept version for a conflict), plus `otherVersion` (the history entry that was not kept) or `duplicateOf` (the other observation). Deleted observations are still returned, with `deletedAt` set |
| `POST` | `/reviews/:id/resolve` | Marks a flag as looked at and records `resolvedBy` and `resolvedAt`. Resolving again keeps the first resolution. Any fix is made by editing or deleting the observation as usual |

Supervisors and administrators work through these on the **Review flagged observations** page (`/reviews`, in the profile menu, W18DAPPLE-53). It lists the open flags, and each one opens a side by side comparison with the differences highlighted and links to open the observations.

### Users

Administrators only. Other roles get 403 `not_permitted`.

| Method | Path | What it does |
| --- | --- | --- |
| `GET` | `/users` | Every staff account, including deactivated ones |
| `POST` | `/users` | Creates an account. Returns 201 |
| `PATCH` | `/users/:id` | Changes `displayName`, `email`, `role` or `isActive`. Only the fields sent are changed |
| `PUT` | `/users/:id/password` | Sets a new password. Body `{ password, temporary }` |

The body for `POST /users` is `{ username, displayName, email, role, password, temporary }`. `email` is optional and `role` defaults to `ranger`. Usernames are 3 to 30 lowercase letters, numbers or underscores.

`temporary` defaults to `true`, which makes the user choose their own password when they next log in. Send `false` to give someone a password they keep, for example a Ranger who would find choosing one hard.

Each route returns the account as `{ id, username, displayName, email, role, isActive, mustChangePassword, createdAt }`. Password hashes are never sent.

Deactivating someone or resetting their password logs them out on every device. Administrators cannot deactivate themselves or remove their own administrator role.

| Code | Status | When |
| --- | --- | --- |
| `weak_password` | 400 | The password breaks the password rules (see Authentication) |
| `cannot_change_own_account` | 400 | An administrator tried to deactivate or demote themselves |
| `not_found` | 404 | The user does not exist |
| `username_taken` | 409 | The username or email is already in use |

### Map (W18DAPPLE-51)

| Method | Path | What it does |
| --- | --- | --- |
| `GET` | `/map` | Active monitoring sites with coordinates, and observations with coordinates. `?days=7`, `30` (default), `90`, `365` or `all` sets the period, the same way as the dashboard. `?categoryId=` limits it to one activity |

The response is `{ days, scope, sites, observations, withoutCoordinates }`. Each observation has `id`, `status`, `observedAt`, `categoryName`, `place` (site name, or the typed location), `recordedBy`, `latitude` and `longitude`. Observations without coordinates are left off, and `withoutCoordinates` says how many there were. Rangers get their own observations (`scope: "own"`), supervisors and administrators get everyone's (`scope: "all"`).

The **Maps & Locations** page (`/maps`) and the map panel on the Reports dashboard use it. The map is drawn with [Leaflet](https://leafletjs.com) on OpenStreetMap tiles, which works with touch on the iPad (drag to pan, pinch to zoom, tap a marker for a summary). The tiles need an internet connection, so offline the page says the map background can't load, and the markers and lists still show the observations saved on the device.

## Testing

Tests use Vitest and sit next to the code they test, named `*.test.ts` or `*.test.tsx`. Backend tests call the Hono app directly with `app.request()`, so no server needs to be running. Frontend tests use React Testing Library and need `// @vitest-environment jsdom` as the first line of the file so they run in a simulated browser.

## Database

The database is Supabase Postgres, hosted in Sydney (`ap-southeast-2`). There is one Supabase project, `ranger-field-data`.

The API connects through `server/db/client.ts`, which uses Drizzle on top of the postgres.js driver. The connection is only opened the first time a database route is used, so tests and CI can import the app without a database.

Supabase offers several ways to connect. We use:

- **Transaction pooler (port 6543)** for the API, in `DATABASE_URL`. Vercel starts many short lived copies of the API, and if each one opened its own connection we would quickly hit Supabase's connection limit. The pooler shares a small number of connections between them. It does not support prepared statements, which is why the client sets `prepare: false`.
- **Session pooler (port 5432)** for running migrations, in `MIGRATION_DATABASE_URL`. Migrations need a normal long lived connection.

We do not use the direct connection (`db.<ref>.supabase.co`) because on the free plan it only works over IPv6.

Supabase project settings:

- **Data API is turned off.** Supabase can publish an automatic REST API for every table, reachable with a public key. We do not use it, since all data goes through our own API, and leaving it on would risk exposing tables.
- **Automatic RLS is turned on.** Row Level Security is enabled on every new table, as a second safety net in case the Data API is ever turned on. It does not affect our API, which connects as the table owner.

### Schema

The schema is defined in `server/db/schema.ts`. Column names are camelCase in TypeScript and snake_case in Postgres (`createdAt` becomes `created_at`).

| Table | Purpose |
| --- | --- |
| `users` | Staff accounts with a role (ranger, supervisor or administrator), password hash, lockout fields and an active flag |
| `sites` | Named monitoring sites, e.g. the bird survey locations |
| `species` | Species list (bird, turtle or other) with common, scientific and Gamilaraay/Yuwaalaraay names, who added each one and whether it needs an administrator to review it |
| `categories` | Activity types such as Bird Survey, including ones created by Rangers |
| `category_versions` | The field definitions for each category, as JSON. A new version is added on every change |
| `observations` | Field observations: date and time, location, notes, and category specific values in `data` |
| `observation_staff` | Staff present for each observation |
| `photos` | Photo records. The images themselves are stored in Supabase Storage |
| `sessions` | Login sessions: the user, a SHA-256 hash of the session token, and when it expires |
| `observation_history` | A copy of each observation every time it is saved, with who changed it and the version. Append only |
| `review_flags` | Sync conflicts and possible duplicates waiting for a supervisor, and who resolved them |

How it is designed:

- **Common fields are columns, activity specific fields are JSON.** Every observation has the same columns for date, location, staff and notes, which makes searching and exporting straightforward. Fields that only some activities have (bird counts, turtle measurements, nest status) go in `observations.data`, shaped by the category's field definitions. New activity types can be added by Rangers without changing the database.
- **Categories are versioned.** Editing a category adds a new row to `category_versions` instead of changing the old one. Each observation points at the exact version it was recorded with, so old records keep their original fields.
- **IDs for records created in the field are generated on the device.** Observations, categories, category versions and photos can all be created offline, so their UUIDs are made on the iPad and kept when uploaded. Uploading the same record twice updates it rather than creating a duplicate. Users, sites and species are created online by administrators, so their IDs come from the database.
- **Sync status is not stored on the server.** Pending, Synced and Failed only exist on the device. Anything in the database has been synced.
- **Records are soft deleted.** Observations and photos get a `deleted_at` time instead of being removed, so deletions reach other devices and nothing is lost by mistake. Users, sites and species are deactivated or archived instead of deleted, because old observations still refer to them.
- **Conflict detection fields.** `version` goes up on every edit, `created_at` and `updated_at` are the device's times, and `server_updated_at` is set by the server on every write so devices can ask for changes since their last sync.
- **Database checks.** A complete (non draft) observation must have an activity category, a date and time and either a site or a typed location name. Drafts can be saved without any of these. Coordinates must be valid. Usernames, emails, site names and category names are unique ignoring case.

`updated_at` and `server_updated_at` are updated by Drizzle when rows are changed through the app. Changes made directly in SQL do not update them.

Migration `0003_observation_history` includes a hand written trigger that makes `observation_history` append only. Drizzle does not track triggers, so it will not appear in the schema snapshot.

### Changing the schema

1. Edit `server/db/schema.ts`.
2. Run `npm run db:generate`. This writes a new SQL file to `server/db/migrations/`. Use `npx drizzle-kit generate --name short_description` to give it a readable name.
3. Read the generated SQL and commit it with the schema change.
4. Apply it with `npm run db:migrate`. This needs `MIGRATION_DATABASE_URL` in `.env`. Since there is only one database, only Aarush applies migrations, after the change has been merged.

Never edit a migration that has already been applied. Make a new one instead.

### Seed data

The development database has been loaded with sample data from `server/db/seed-data.ts`, so the observation form has something to choose from:

| What | Details |
| --- | --- |
| 6 sites | "Bird Survey Site 1" to "Bird Survey Site 6", with sample coordinates near Walgett |
| 15 species | 12 birds and 3 freshwater turtles, with common and scientific names |
| 4 categories | Bird Survey, Turtle Survey, Turtle Nest Protection and Turtle Sighting, each with version 1 of its form, based on the Rangers' brief |
| 4 observations | One complete sample per category, created by `carlson`, with "Sample data" in the notes |

No users are created. Categories belong to `admin1` and the sample observations to `carlson`, so both accounts must exist before seeding.

Placeholders to replace once the client provides the real information:

- The six sites. The real bird survey sites have not been provided, and real site locations may be culturally sensitive.
- The species list. Gamilaraay/Yuwaalaraay names are left empty on purpose, since they need to come from the Rangers or Elders.
- The turtle gender options (Male, Female, Unknown), age options (Hatchling, Juvenile, Adult, Unknown) and units (cm and g).

**Category forms.** Each category's form is a list of field definitions (see `FieldDefinition` in `seed-data.ts`). Fields have a `key`, `label` and `type` (`text`, `number`, `boolean`, `select`, `date`, `time`, `photo`, `species` or `group`), plus options where relevant: `required`, `requiredWhen` (required only when another field has a certain value, e.g. cause of death when status is dead), `min`, `max`, `unit`, `options` for selects, `speciesGroup` for species fields, and `repeatable` and `fields` for groups. Values are saved in `observations.data` under each field's key. Date, staff, location, photos and notes are not in the form because every observation already has them.

**Running it again.** `npm run db:seed` can be run more than once and never deletes anything. Sites, species and categories are updated to match `seed-data.ts`. Category versions and sample observations are only added if missing, so a version already used by observations is never changed, and samples edited in the app are left alone. To change a built-in form, add a new version with the next version number rather than editing version 1. Like migrations, only Aarush runs the seed against the shared database.

### Backups and restore

The database and the photo files are backed up every night by GitLab CI (W18DAPPLE-43). Supabase's free plan has no backups of its own, so we make our own.

| | |
| --- | --- |
| How often | Daily, from a pipeline schedule on `main` |
| What | Everything in our `public` schema (all tables and data) and the `drizzle` migration history. Supabase's own internal schemas are left out. |
| Photos | Every image in the `observation-photos` bucket, copied by a second job, `backup-photos`. Photos that were removed in the app are included, since their images are kept |
| Format | A `pg_dump` custom format file, `ranger-db-<date>T<time>Z.dump` (UTC). Photos are JPEG files under `photos/<observation id>/<photo id>.jpg`, the same paths as in the bucket, with the list in `photos.txt` |
| Where | Kept as a GitLab job artifact, on UNSW's GitLab servers, separate from Supabase |
| How long | Each backup expires after 8 days, so at least 7 daily backups always exist |
| Check | The `backup` job reads the file back with `pg_restore --list` and fails if it is not a valid backup. `backup-photos` fails if a photo listed in the database could not be downloaded |

The `backup` and `backup-photos` jobs in `.gitlab-ci.yml` only run from the schedule, and the nightly pipeline runs nothing else. They are separate jobs so that a problem with the photos never costs us that night's database backup.

The photo job copies the whole bucket every night, so its artifact grows with the number of photos (up to 2 MB each). GitLab limits how big one job's artifacts can be (**Settings > CI/CD > General pipelines > Maximum artifacts size**). If the job starts failing at the upload step, that limit has been reached and the photos need to go somewhere bigger.

**Security.** A backup holds every observation, every photo and every user's password hash. Project members can download job artifacts, so treat backups as sensitive: never share them or commit them. Before real Ranger data goes in, backups should be encrypted.

#### Setting it up (once, needs Maintainer access)

1. **Settings > CI/CD > Variables > Add variable.** Key `MIGRATION_DATABASE_URL`, value the Supabase session pooler connection string (port 5432). Tick **Masked** and **Protected**. Protected means only pipelines on protected branches such as `main` can read it. Add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` the same way for the photo backup. The service role key can read and write everything in the project, so it must be masked and protected.
2. **Build > Pipeline schedules > New schedule.** Interval `0 2 * * *` (2am daily), timezone Sydney, target branch `main`.
3. Press **Run** (the play button) on the schedule, then open the `backup` job and check it passed and has a `.dump` file under **Job artifacts**. Check `backup-photos` passed too. Its log ends with the number of photos and their total size.

#### Downloading a backup

**Build > Pipelines**, filter by **Source: schedule** (or open the schedule's last pipeline), open the `backup` job, then **Job artifacts > Download**. The zip contains the `.dump` file. The photos are in the `backup-photos` job of the same pipeline.

#### Restoring

Restoring needs `pg_restore` and `psql` version 17 or newer. On a Mac: `brew install libpq`, then add its `bin` folder to your `PATH` as Homebrew explains.

To check a backup, or to rebuild into a new database:

1. Create an empty target database, e.g. a second Supabase project in Sydney. Never test a restore on the live database.
2. Restore into it with the target's session pooler URL:
   ```bash
   pg_restore --no-owner --no-privileges --dbname "<target session pooler URL>" ranger-db-<date>.dump
   ```
   An error saying schema `public` already exists is expected and harmless, since every new database has one.
3. Compare row counts between the live database and the restored one:
   ```bash
   psql "<URL>" -c "select 'users' t, count(*) from users union all select 'observations', count(*) from observations union all select 'sites', count(*) from sites union all select 'species', count(*) from species"
   ```

To put the photos back, use the photo backup from the same night as the database backup:

1. Create the bucket in the target project. `npm run db:migrate` will not do it, because the restored migration history says it has already run:
   ```bash
   psql "<target session pooler URL>" -f server/db/migrations/0005_observation_photo_bucket.sql
   ```
2. From the unzipped photo backup, upload each file to the path it was saved under:
   ```bash
   cd backups/photos
   find . -name '*.jpg' | sed 's|^\./||' | while read -r path; do
     curl --fail -sS -X POST -H "Authorization: Bearer <target service role key>" -H "Content-Type: image/jpeg" \
       --data-binary "@$path" "<target SUPABASE_URL>/storage/v1/object/observation-photos/$path"
   done
   ```
3. Open a record with photos in the app and check they show.

To recover the live database after data loss, first restore into a new project as above and check it, then either point `DATABASE_URL` (in Vercel and `.env`) at the new project, or copy the missing rows back. Do not run `pg_restore --clean` against the live database without the team agreeing first, since it drops and recreates every table.

#### Restore tests

| Date | Backup used | Restored into | Result |
| --- | --- | --- | --- |
| 17 Nov 2026 | Made with the exact `pg_dump` command from the `backup` CI job, on a local database with the 5 migrations and the sample data, plus history and review flag rows | A second empty local Postgres 17 database, with the restore steps above | Passed. All 12 tables (including `drizzle.__drizzle_migrations`) have the same row counts and contents. The only error was the expected `schema "public" already exists`. The history table still refuses UPDATE and DELETE after the restore |
| Still to do | A real nightly backup downloaded from GitLab | A second Supabase project | Not tested. Do this once the schedule is switched on |
| Still to do | A photo backup from the `backup-photos` job | The bucket of a second Supabase project | Not tested |

## Authentication

Login is built in our own API (W18DAPPLE-1). We do not use Supabase Auth.

| Route | What it does |
| --- | --- |
| `POST /api/auth/login` | Body `{ username, password }`. Returns `{ user, expiresAt }` and sets the session cookie |
| `POST /api/auth/logout` | Ends the session and clears the cookie |
| `GET /api/auth/me` | Returns `{ user, expiresAt }` for the logged in user, or 401 |
| `POST /api/auth/change-password` | Body `{ currentPassword, newPassword }`. Returns `{ user }` |

`user` is `{ id, username, displayName, role, mustChangePassword }`. Errors are `{ error, message }`, where `error` is a fixed code for the frontend to check (`invalid_credentials`, `not_authenticated`, `password_change_required`, `not_permitted`, ...) and `message` is plain-English text that can be shown to the user as is.

How it works:

- **Passwords** are hashed with bcrypt (cost 12) using `bcryptjs`, which is pure JavaScript and so works on Vercel without native builds.
- **Sessions.** Logging in creates a random 256-bit token. The browser keeps it in an `HttpOnly`, `SameSite=Strict` cookie (and `Secure` over HTTPS) limited to `/api`. The `sessions` table only stores its SHA-256 hash. A session lasts 30 days and is extended (at most once a day) whenever it is used, so a Ranger who uses the app regularly stays logged in. Logging out deletes the session, and a deactivated user is logged out straight away.
- **Wrong passwords.** Wrong usernames and wrong passwords get the same reply and take the same time. Accounts are not locked after failed attempts (removed at the client's request), so `failed_login_attempts` and `locked_until` in `users` are currently unused.
- **Temporary passwords.** While `must_change_password` is true, the user can only use `/auth/me` and `/auth/change-password`; every other route returns 403 `password_change_required`.
- **New passwords** need at least 8 characters, spaces allowed, and are refused if they are very common or the same as the username. There are no "must include a symbol" rules, since several words together are easier to remember and harder to guess.

### Roles

There is no public sign up. Every account has one of three roles:

| Role | Can do |
| --- | --- |
| `ranger` | Record observations, and view, edit and delete their own |
| `supervisor` | Everything a Ranger can, for everyone's observations |
| `administrator` | Everything a supervisor can, and manage staff accounts, species and monitoring sites |

**Creating users.** Administrators add staff on the Manage users page (`/users`, in the profile menu). From there they can also change roles, reset passwords and deactivate accounts. A new account or reset password can be temporary, so the user chooses their own at next login, or one they keep.

To create the first administrator, run `npm run user:create` (needs `DATABASE_URL` in `.env`). It asks for the username, display name, role and password and saves the password as a bcrypt hash. Running it with an existing username resets that user's password. Do not add users with the Insert button in Supabase: `password_hash` must be a bcrypt hash, so a password typed there can never log in.

**Protecting routes.** Every route added in `createApp` after `requireAuth` needs a login, so new routes are protected by default. Inside a route, `c.get('auth').user` is the logged in user. For role checks add `requireRole`, which returns 403 `not_permitted` for other roles:

```ts
routes.use('*', requireRole('administrator'))                 // every route in this group
routes.get('/report', requireRole('supervisor', 'administrator'), getReport)  // one route
```

On the frontend, wrap a page in `RequireRole` so other roles see "Not permitted":

```tsx
<Route path="/users" element={<RequireRole roles={['administrator']}><ManageUsers /></RequireRole>} />
```

**Offline.** The server can only check a session when the device is online. After logging in, the frontend should keep the returned `user` and `expiresAt` on the device so the app can be used offline. When it syncs and gets a 401, the session has expired: keep the pending observations and ask the user to log in again (W18DAPPLE-1 AC7).

## Deployment

Team members do not need to do anything in this section to develop locally.

The app is hosted on Vercel as a single project (`ranger-field-data`). Vercel builds the app with `npm run build`, serves the frontend from `dist/` as static files, and runs `api/index.ts` as a serverless function. HTTPS is provided by Vercel automatically.

Settings live in `vercel.json`:

- `buildCommand` is `npm run build` so that type errors fail the deployment (Vercel would otherwise run `vite build` and skip the type check).
- `regions` is set to `syd1` so the API runs in Sydney. Vercel defaults to Washington DC, which would send Ranger data through the US and add a lot of latency on the way to the database in Sydney. The free plan allows one region, which is all we need.
- `rewrites` sends every `/api/...` request to the single function at `api/index.ts`, and Hono does the routing from there.

Static files (HTML, JavaScript, CSS) are served from Vercel's global network. They do not contain any Ranger data.

### Releasing

GitLab CI only runs checks (`check`) and the nightly backups. It does not deploy. Production releases are deployed manually with the Vercel CLI by someone with access to the `ranger-field-data` project. `vercel.json` sets `git.deploymentEnabled` to `false`, so pushing to GitLab never deploys on its own.

After deploying, check that:

- https://ranger-field-data.vercel.app loads
- `/api/health` returns `{"status":"ok"}`
- `/api/health/db` returns `{"database":"ok"}`
- the `x-vercel-id` response header on `/api/health` contains `syd1` (check with `curl -sI https://ranger-field-data.vercel.app/api/health`)

`vercel link` creates a `.vercel/` folder and may create `.env.local`. Both are gitignored and should not be committed.

`.vercelignore` stops `.env` files being uploaded when deploying from a laptop. The Vercel CLI does not read `.gitignore` and by default only skips `.env.local`.

Environment variables for deployments are set in Vercel (Project Settings > Environment Variables, or `npx vercel env add`), not in a file. `DATABASE_URL` is set for Production.

## Tech stack

| Part | Choice | Status |
| --- | --- | --- |
| Language | TypeScript (frontend and backend) | In use |
| Frontend | React, built with Vite | In use |
| Backend API | Hono, deployed as Vercel Functions | In use |
| Hosting | Vercel, functions in the Sydney region (`syd1`) | In use |
| Database | Supabase Postgres, Sydney region | In use |
| Database access and migrations | Drizzle | In use |
| Photo storage | Supabase Storage, Sydney region | In use once the photo branch is merged |
| Offline storage on the device | IndexedDB through Dexie | Planned |
| Offline app loading | Service worker through `vite-plugin-pwa` | Planned |
| Tests | Vitest | In use |
| CI/CD | GitLab CI (lint, tests, build, nightly backups) | In use |

## Decisions so far

### A web app rather than a native app

Agreed with the client. A native app would mean App Store and Play Store review and packaging, which would take time away from building the actual features in a single term. The app is still designed mainly for iPads and for working without signal.

### React with Vite instead of Next.js

Working offline is the most important requirement. Rangers often have no signal when they are recording observations.

Next.js is built around rendering pages on the server, which does not help when there is no connection. To make it work offline we would have had to turn most of that off and set up extra tooling to cache its output. A Vite React app already runs entirely in the browser, so once its files are cached by a service worker it loads and works with no connection at all.

We also looked at the T3 stack (Next.js, tRPC, Prisma, NextAuth). Apart from the Next.js point above, tRPC does not fit our design, which uses a REST/JSON API, and NextAuth is not a good fit for username and password logins with account lockout and sessions that need to keep working offline.

### Hono for the API

Our architecture has a separate backend split into controllers, services and repositories. Hono is a small TypeScript framework that handles the routing (controller) part of that. We chose it because:

- It is built on the standard web `Request` and `Response` objects, which is what Vercel Functions use, so the same app runs on Vercel and locally without changes.
- It is small, which helps with serverless cold starts.
- It has middleware for things we will need later, like auth checks and CORS.

Express would also have worked but needs more setup to run on Vercel.

The API runs in two ways using the same app:

```
Vercel:      api/index.ts  -->  server/app.ts
Local dev:   server/dev.ts -->  server/app.ts
Docker:      server/serve.ts -->  server/app.ts, plus the files in dist/
```

This means team members can develop and test the API locally without needing a Vercel account.

### Frontend and backend in one repository and one Vercel project

Keeps setup simple. The frontend is served as static files and everything under `/api` is handled by the Hono function. Because both are on the same domain in production, we avoid cross-origin (CORS) issues.

### Supabase for the database, used only as a database

Supabase gives us a managed Postgres database that can be hosted in Sydney, which covers the client's requirement for data to stay in Australia. Postgres also has JSON columns, which we will need for custom observation categories where each category defines its own fields.

We are only using Supabase as a database (and later for photo storage). The frontend never talks to Supabase directly and we are not using Supabase Auth. All data goes through our API so that permissions are checked in one place on the backend, as shown in our architecture.

### One Supabase project for now

We are using a single database for development and for the MVP to keep things simple. This works while all data in it is sample or anonymised data. Before the Rangers start using the app for real, we will either add a separate production database or clear and reseed this one. Automated tests in CI will not touch this database.

### Logging in with a username

Accounts are created by an administrator with a username, and users log in with that username and their password. Some Rangers may not have or regularly use an email address, and the user stories describe username based logins.

### Offline approach

- The app files (HTML, JavaScript, CSS) are cached on the device by a service worker after the first online visit, so the app can open with no connection.
- Observations are always saved to IndexedDB on the device first and marked as Pending.
- Reference data (species, sites, staff, categories) is cached on the device so forms work offline.
- When there is a connection, pending observations are sent to the API and marked as Synced.
- Each observation gets a UUID generated on the device. If an upload goes through but the confirmation is lost, sending it again will not create a duplicate, because the server already has that ID.

Logging in needs a connection. After that, the session is kept on the device so Rangers can keep working offline.

### Observation photo attachments

Migration `0005_observation_photo_bucket.sql` creates the **private** Supabase Storage bucket `observation-photos`, restricted to `image/jpeg` and a maximum object size of 2,000,000 bytes. Aarush applies it after merge through the existing `npm run db:migrate` workflow; teammates do not need to run SQL in the dashboard. It is safe if the bucket was already created manually. Supabase manages the `storage` schema, so this is a custom SQL migration outside the public Drizzle schema. No public or anonymous read/upload policies should be added. Set the server-only `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and optional `SUPABASE_PHOTO_BUCKET` variables in `.env` and Vercel. See [Supabase private bucket documentation](https://supabase.com/docs/guides/storage/buckets/fundamentals).

`shared/photos.ts` holds the compression/upload limit shared by client and server. **2 MB and 2048 pixels are provisional defaults: W18DAPPLE-29 results were not available in the repository.** Replace these with the spike's validated values and update the bucket limit before acceptance. Keep the byte limit below 4,500,000. Each request uploads exactly one binary JPEG, without base64 or multipart overhead.

Camera and library images are re-encoded on the device (which removes EXIF metadata) before IndexedDB storage. Pending blobs stay separate from observation JSON and are uploaded after the observation exists. Sync retries pending photos independently, including after an observation upload succeeded. Photos load through separate authenticated endpoints only when the record is opened, and every download uses the observation service's permission checks. Observation lists never query the photos table or fetch image bytes. Offline photos remain available to the attaching user on that device; remote photos require a connection. Unsupported image formats will be rejected with a relevant error.

Manual device verification: attach multiple large images from the library and camera; confirm previews after saving/reopening; repeat offline and reconnect/sync; simulate an IndexedDB quota failure; check another ranger cannot list/download/upload photos on that observation while supervisors can; inspect Network to confirm one JPEG per upload and no photo requests on Records. Verify camera formats on the target iPad.

Photo removal: each card in the observation editor offers a trash button with inline confirmation. Removals are saved separately on the device and retried by sync when offline. Uploaded photos are soft deleted in the photos table and disappear from authenticated list/download endpoints; private storage objects are retained under the existing soft-delete policy. Deleting before an upload completes leaves a server tombstone so a late upload cannot restore the attachment. The record details viewer is read only; use Edit to remove photographs.

Photo deployment order: configure `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_PHOTO_BUCKET` on the Vercel backend, then have Aarush apply the photo bucket migration through the team migration workflow **before deploying the photo feature**. Any conflicts are to be resolved before applying the migration

Legacy photo compatibility: observations that save old embedded photo fields have not been tested with the shared database. Existing embedded images are therefore preserved on edit and displayed in their original form fields, with an explicit removal option. Updates may retain unchanged images at their saved field/row; newly embedded or modified images are rejected by the observation service after permissions are checked. Creation still rejects embedded images. Existing images are not automatically discarded or migrated; all newly attached photos use the separate photos API.
