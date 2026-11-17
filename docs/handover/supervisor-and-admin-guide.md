# Supervisor and Administrator guide

For Supervisors and Administrators. Everything in the [Ranger guide](ranger-guide.md) also applies to you.

## What is different for you

| | Ranger | Supervisor | Administrator |
| --- | --- | --- | --- |
| See, fix and delete records | Their own | Everyone's | Everyone's |
| Maps and Reports | Their own records | Everyone's records | Everyone's records |
| Review flagged records | No | Yes | Yes |
| See a record's edit history | No | Yes | Yes |
| Export records to a file | No | Yes | Yes |
| Manage users, species and sites | No | No | Yes |

Rangers who try to open the review pages are blocked.

## Checking records (Supervisors and Administrators)

The app flags a record for checking in two cases:

- **Sync conflict.** Two people changed the same record. The newest change was kept. The other change is saved in the history.
- **Possible duplicate.** Two records have the same activity, site, date and staff. Both are kept. Nothing is deleted for you.

### Steps

1. Tap your picture at the top, then **Review flagged observations**.
2. The **Open flags** list shows what needs checking. Tap one.
3. The page shows the two versions **side by side**.
   - For a conflict: the **Kept version** and the **Other version (not kept)**, with who made it and when.
   - For a duplicate: the two records.
4. Decide what to do.
   - If the kept version is right, do nothing to the record.
   - If something from the other version should be kept, open the record and edit it.
   - If one duplicate is a mistake, open it and delete it.
5. Tap **Mark as resolved**. The app saves who resolved it and when.

Resolving a flag does not change any record. It only says you looked.

### Seeing who changed a record

Open the record. You can see every saved version with who changed it and when. This includes versions that lost a conflict and deleted records. Nobody can change or remove this history, not even through the database.

## Photos

You can see the photos on everyone's records. Rangers only see the photos on their own. Open a record and tap **View details**, or open it with **Edit** to remove a photo.

## Maps and Reports

You see everyone's records on **Maps** and **Reports**. The staff name is shown on each record in the list. Records with no coordinates are left off the map but still counted in the report.

## Managing users (Administrators)

1. Tap your picture, then **Manage users**.
2. Fill in **Name**, **Username**, **Role** and **Password**. Email is optional.
3. Tick **Ask them to choose their own password when they next log in** if the password is temporary.
4. Tap **Add staff member**.

| Job | How |
| --- | --- |
| Forgotten password | Find the person in **Manage users** and tap **Reset password**. |
| Someone leaves | Find the person in **Manage users** and deactivate them. Their records stay. |
| Change a role | Find the person in **Manage users** and change their role. |

Have at least 2 Administrators. There is no password reset by email and no lockout.

## Sites and species (Administrators)

Tap your picture, then **Manage sites** or **Manage species**. You can add, view and edit each. Only Administrators can edit these lists.

- **Sites** appear on the Rangers' form and on the map. Give a site its coordinates so it shows on the map. Archive a site to stop it being offered. Old records keep it. Some site locations may be culturally sensitive, so decide who should see them.
- **Species** can also be added by a Ranger who cannot find one with no signal. These show under **Needs review**. Check the name and group, fix them if needed, then tap **Approve**, or archive any that are mistakes.

## Reference categories (new kinds of record)

Supervisors and Administrators can add a new kind of record. Tap **New Observation**, then **+ Create category**. Rangers do not see this button. Old records keep their old questions when a form changes.

## Exporting data

Open **Records**. When the list has records, **Export CSV** appears above it. Rangers do not see this button.

1. Use the filters to show only the records you want.
2. Tap **Export CSV**. The app saves a file called `observations-` and today's date, for example `observations-2026-11-17.csv`. It opens in Excel.

What is in the file:

- It has the records you can see in the list, so the filters decide what is exported.
- It has one row for each record. If a record has a repeating list, such as a bird survey with three species, it has one row for each item.
- It has the usual details: activity, date, time, site, coordinates, staff present, notes, who recorded it and when it was last changed.
- It has a column for each question on the activity's form.
- Photos show as "Photo attached". The pictures are not in the file.

If the app cannot load a form's questions, for example with no signal, it still exports. It then tells you which activities are missing their columns. Connect to the internet and export again.

## Before you use the app for real

Work through the checklist in [Things still to do](things-still-to-do.md). It covers moving accounts to your own names, real sites and animals, removing sample records, and turning on backups.

## Looking after the system

Backups, hosting and moving the code to the client are in [Looking after the app](looking-after-the-app.md) and the [project README](../../README.md#backups-and-restore). Hand those pages to your IT helper.
