# Ranger Field Data app

Made for the Ngarrangarra-li Walaaybaa Rangers, Dharriwaa Elders Group, Walgett.

## What the app does

- Rangers use it on the iPad.
- It replaces the paper forms.
- You can use it in the bush with no signal.
- When the iPad has signal again, it sends your records to the main store.

## Read these pages

1. [How it works](how-it-works.md)
2. [Ranger guide](ranger-guide.md)
3. [Supervisor and Administrator guide](supervisor-and-admin-guide.md)
4. [Why we made it this way](why-we-made-it-this-way.md)
5. [Looking after the app](looking-after-the-app.md)
6. [Things still to do](things-still-to-do.md)
7. [Maintainer guide](maintainer-guide.md), for your IT helper

## Who can do what

| Person | What they can do |
| --- | --- |
| Ranger | Make records. Fix or delete their own records. |
| Supervisor | Same as a Ranger, for everyone's records. Sees the list of records to check. |
| Administrator | Same as a Supervisor. Adds people to the app and changes passwords. |

## What works now

- Logging in
- Making, fixing and deleting records
- Using the app with no signal
- Sending records when signal comes back
- Making new kinds of record (new forms)
- Adding people to the app
- Maps of where records were made
- Reports
- Adding and changing sites and animals inside the app
- Photos on records
- A warning before logging out or switching user, with a **Sync first** button
- Exporting records to a CSV file (Supervisors and Administrators)
- Tests run on every change, and a copy of the records is saved every night (a person with Vercel access puts new versions live by hand)

---

### For your IT helper

This is the `main` branch as of 17 November 2026. The technical reference (every API route, the database tables, backup and restore steps) is in the [project README](../../README.md).
