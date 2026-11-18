# Things still to do

## Before you use it for real

- [ ] Move the accounts to your own names. Right now students own them.
- [ ] Turn on the nightly copy of the records.
- [ ] Put in your real sites.
- [ ] Put in your real animal list.
- [ ] Add Gamilaraay and Yuwaalaraay names for the animals.
- [ ] Remove the sample records. They say "Sample data".
- [ ] Turn off the students' test accounts.
- [ ] Make an account for every Ranger and Supervisor.
- [ ] Have at least 2 Administrators.

## Please think about

- Some site locations may be culturally sensitive. Decide who should see them.

## Things to know

- Records that say **Pending** are only on the iPad. If the iPad is lost, they are lost.
- Check the iPad clock is right. Records use the iPad's time.
- Photos are shrunk on the iPad to about 2 MB each. This limit is not final. It was set before the field test results were available.

## Who to ask

| Part of the app | Person | Phone or email |
| --- | --- | --- |
| Main store and sending records | Aarush | |
| Logging in and accounts | Vatsal | |
| Records, changes and checking | Tharshan | |
| Forms | Armaan | |
| Login screen and making records | Zach | |
| Photos | Carlson | |

---

### For your IT helper

**Transfers**
- Move the code from UNSW GitLab to a repository the client owns. The UNSW repository will not stay available after the course.
- Transfer the Supabase and Vercel projects to the client. After the transfer, change the database password and update `DATABASE_URL`.
- Remove student members once the client has access.
- After the Vercel project moves, update the three `VERCEL_` variables in GitLab, or deployment will fail.
- Photos need three settings in Vercel and `.env`: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and optionally `SUPABASE_PHOTO_BUCKET`. Add them, then apply the migration that creates the bucket (`npm run db:migrate`). Keep the service key private. It lets the server read every photo.

**Known limits**
- Photos are JPEG files in a private Supabase Storage bucket, `observation-photos`. They are shrunk to 2 MB and 2048 pixels on the iPad. These limits are provisional (`shared/photos.ts`, and the bucket limit in migration `0005`). Change both together once the real figures are known.
- The nightly backup copies the photo files as well as the database, in a second job (`backup-photos`). It needs `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` as masked, protected CI variables. Restoring photos has not been tested yet.
- Photos saved before this change are still inside `observations.data` as data URLs. They still show, and are kept when the record is edited.
- There is no password reset by email and no account lockout (removed at the client's request).
- The Docker setup is for testing and for running the app somewhere other than Vercel. It has not been used to host the live app. Photos do not upload in it.
- The app deploys to Vercel from GitLab CI when a change is merged into `main` and the checks pass. This needs `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` set once in GitLab. The steps are in the [project README](../../README.md). Vercel's own Git deployments are switched off, so nothing goes live unless the checks pass.
- The backup and restore steps have been tested on a local database (17 Nov 2026). A real nightly backup has not yet been restored into a second Supabase project. Do that once the schedule is on. Encrypt backups before real data goes in.
