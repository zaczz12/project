# How it works

The app has 3 parts.

```mermaid
flowchart LR
  A["1. The iPad<br/>Keeps your records"] -- "sends records<br/>when there is signal" --> B["2. The website<br/>Checks the records"]
  B --> C["3. The main store<br/>Keeps everyone's records safe"]
```

## 1. The iPad

- You make a record on the iPad.
- The iPad keeps it straight away.
- This works with no signal.

## 2. The website

- The website checks each record.
- It checks who you are.
- It stops people seeing things they should not see.

## 3. The main store

- All records from all iPads end up here.
- A copy is saved every night, in case something goes wrong.

## What the coloured words on a record mean

| Word | What it means | What to do |
| --- | --- | --- |
| **Pending** | The record is only on this iPad. | Find signal. The app will send it. |
| **Synced** | The record is safe in the main store. | Nothing. It is safe. |
| **Failed** | The record could not be sent. | Read the message. Fix the record. |

## When does the app send records?

The app sends records by itself:

- when you open the app
- when signal comes back
- every 2 minutes while there is signal

You can also press **Sync now**.

## If two people change the same record

- The app keeps the newest change.
- The other change is not lost. It is saved too.
- A Supervisor is told to check it.

---

### For your IT helper

| Part | Technology | Code |
| --- | --- | --- |
| App | React, Vite, Tailwind. Installable web app (service worker) | `src/` |
| Storage on the iPad | IndexedDB (Dexie) | `src/helper/offlineDb.ts` |
| Sending records | Sync engine | `src/helper/sync.ts`, `src/sync/SyncProvider.tsx` |
| Website (API) | Hono on Vercel, Sydney (`syd1`) | `server/`, `api/index.ts` |
| Main store | Supabase Postgres 17, Sydney | `server/db/schema.ts` |
| Nightly copy | GitLab CI `pg_dump` | `.gitlab-ci.yml` |
| Running it without Vercel | Docker: the app and a Postgres database in containers | `Dockerfile`, `docker-compose.yml`, `server/serve.ts` |
| Going live | GitLab CI runs the checks and the nightly backups only. Someone with access to the Vercel project deploys by hand with the Vercel CLI | `.gitlab-ci.yml`, `vercel.json` |

- Categories upload before observations. Each edit carries `baseVersion`; on conflict the later `updatedAt` wins and the other edit goes to `observation_history` with a review flag.
- Passwords are bcrypt hashes. Sessions are `HttpOnly` cookies lasting 30 days. Role checks are done on the server.
- The Supabase Data API is off and Row Level Security is on. All data goes through our API.
