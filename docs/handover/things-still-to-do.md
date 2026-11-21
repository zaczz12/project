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
| Main store and sending records | Aarush | z5480643@ad.unsw.edu.au |
| Logging in and accounts | Vatsal | z5481580@ad.unsw.edu.au |
| Records, changes and checking | Tharshan | z5479691@ad.unsw.edu.au |
| Forms | Armaan | z5481460@ad.unsw.edu.au |
| Login screen and making records | Zach | z5594461@ad.unsw.edu.au |
| Photos | Carlson | z5582492@ad.unsw.edu.au |

---

### For your IT helper

**Transfers**
- Move the code from UNSW GitLab to a repository the client owns. The UNSW repository will not stay available after the course.
- Transfer the Supabase and Vercel projects to the client. After the transfer, change the database password and update `DATABASE_URL`.
- Remove student members once the client has access.
- After the Vercel project moves, whoever deploys needs access to the new Vercel project, and should run `vercel link` again.
- Photos need three settings in Vercel and `.env`: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and optionally `SUPABASE_PHOTO_BUCKET`. Add them, then apply the migration that creates the bucket (`npm run db:migrate`). Keep the service key private. It lets the server read every photo.

**Known limits**
- Photos are JPEG files in a private Supabase Storage bucket, `observation-photos`. They are shrunk to 2 MB and 2048 pixels on the iPad. These limits are provisional (`shared/photos.ts`, and the bucket limit in migration `0005`). Change both together once the real figures are known.
- The nightly backup copies the photo files as well as the database, in a second job (`backup-photos`). It needs `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` as masked, protected CI variables. Restoring photos has not been tested yet.
- Photos saved before this change are still inside `observations.data` as data URLs. They still show, and are kept when the record is edited.
- There is no password reset by email and no account lockout (removed at the client's request).
- The Docker setup is for testing and for running the app somewhere other than Vercel. It has not been used to host the live app. Photos do not upload in it.
- Nothing goes live by itself. GitLab CI only runs the checks and the nightly backups. Someone with access to the `ranger-field-data` Vercel project deploys by hand with the Vercel CLI, and Vercel's own Git deployments are switched off. The steps are in the [project README](../../README.md#releasing).
- The backup and restore steps have been tested on a local database (17 Nov 2026). A real nightly backup has not yet been restored into a second Supabase project. Do that once the schedule is on. Encrypt backups before real data goes in.
