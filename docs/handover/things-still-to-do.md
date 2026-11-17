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

## Not finished yet

- Exporting records
- Photo changes from the latest feedback

## Things to know

- Records that say **Pending** are only on the iPad. If the iPad is lost, they are lost.
- Check the iPad clock is right. Records use the iPad's time.
- Photos can be up to 5 MB each.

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

**Known limits**
- Photos are stored as data URLs inside `observations.data`. Moving them to Supabase Storage is recommended; the `photos` table is already there.
- There is no password reset by email and no account lockout (removed at the client's request).
- Deployment is not in CI yet.
- The backup and restore steps have been tested on a local database (17 Nov 2026). A real nightly backup has not yet been restored into a second Supabase project. Do that once the schedule is on. Encrypt backups before real data goes in.

**Unmerged branches**
- `carlson_feat/photo_observation`
- `carlson_feat/switch_user`
- `vatsal_feat/export`
