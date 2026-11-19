# Maintainer guide

For your IT helper, or any developer looking after the app after handover. This page lists where each job is explained. It does not repeat the details.

## Start here

1. Read [How it works](how-it-works.md), then its "For your IT helper" section.
2. Work through the **Transfers** list in [Things still to do](things-still-to-do.md#for-your-it-helper). It covers moving the code, Supabase and Vercel to the client, and changing the database password.
3. Work through the "Before you use it for real" checklist on the same page.
4. Set up backups and the deployment variables (below), then do a test restore.

## Setting up

| Job | Where |
| --- | --- |
| What you need installed, and first-time setup | [Project README, Getting started](../../README.md#getting-started) |
| Settings the app needs (`DATABASE_URL` and others) | [Project README, Environment variables](../../README.md#environment-variables) |
| Run the app on your own computer | [Project README, Running locally](../../README.md#running-locally), and "Run it locally" in [Looking after the app](looking-after-the-app.md) |
| Run the app in Docker, with its own database and sample records | [Project README, Running with Docker](../../README.md#running-with-docker), and "Run it with Docker" in [Looking after the app](looking-after-the-app.md) |
| Make the first administrator | "First administrator" in [Looking after the app](looking-after-the-app.md) |
| Check the app is up (`/api/health`) | "Check it is up" in [Looking after the app](looking-after-the-app.md) |
| Which services are used | "Services used" in [Looking after the app](looking-after-the-app.md) |

## Putting the app live

| Job | Where |
| --- | --- |
| How a change goes live (checks in GitLab CI, then a manual Vercel CLI deploy) | [Project README, Deployment](../../README.md#deployment) |
| The one-time GitLab and Vercel setup | [Project README, Deployment](../../README.md#deployment) |
| After the Vercel project moves | "Transfers" in [Things still to do](things-still-to-do.md#for-your-it-helper) |

## The database

| Job | Where |
| --- | --- |
| Tables and what they hold | [Project README, Schema](../../README.md#schema) |
| Change the tables | [Project README, Changing the schema](../../README.md#changing-the-schema) |
| Load sample data | [Project README, Seed data](../../README.md#seed-data) |
| Back up the database | [Project README, Backups and restore](../../README.md#backups-and-restore) |
| Restore from a backup | [Project README, Backups and restore](../../README.md#backups-and-restore) |
| What has been tested | [Project README, Restore tests](../../README.md#restore-tests) |

Two things about backups:

- The nightly backup is built but must be switched on. It needs a masked, protected CI variable and a pipeline schedule.
- The backup saves the database only. **Photo files are not included.** Back up the `observation-photos` storage bucket separately.

## Looking after the code

| Job | Where |
| --- | --- |
| How the code is laid out | [Project README, Project structure](../../README.md#project-structure) |
| Every API route | [Project README, API](../../README.md#api) |
| Run the tests | [Project README, Testing](../../README.md#testing) |
| Logins, sessions and roles | [Project README, Authentication](../../README.md#authentication) |
| Why things were built this way | [Why we made it this way](why-we-made-it-this-way.md), and [Project README, Decisions so far](../../README.md#decisions-so-far) |
| How offline sync works | [How it works](how-it-works.md), and [Category sync](../category-sync.md) |

After you pull new code, run `npm install`. New packages are added from time to time, and the tests will not load without them.

## Looking after people

| Job | Where |
| --- | --- |
| Add a person, reset a password, remove someone | [Looking after the app](looking-after-the-app.md) |
| What each role can do | [Supervisor and Administrator guide](supervisor-and-admin-guide.md) |
| What Rangers see | [Ranger guide](ranger-guide.md) |

## Known limits

The list of known limits is in [Things still to do](things-still-to-do.md#for-your-it-helper), under "Known limits". Read it before real data goes in.
