# Why we made it this way

## It works with no signal

**Why:** there is often no signal on country. You should never lose a record because the signal dropped.

**Watch out:** records only on the iPad are not safe yet. Get signal often so they are sent.

## It is a website on the iPad, not an App Store app

**Why:** it is free. Every iPad gets new versions by itself. There is nothing to install from the App Store.

**Watch out:** put the app on the iPad home screen. Open it at least every 2 weeks.

## Log in with a username, not an email

**Why:** not everyone has an email address. An Administrator makes each person's account.

**Watch out:** if someone forgets their password, an Administrator gives them a new one.

## You stay logged in for 30 days

**Why:** so you can work in the bush without needing to log in again.

## Nothing is ever really deleted

**Why:** mistakes can be fixed. These records of work on country matter for years to come.

## Every change is remembered

**Why:** a Supervisor can see who changed a record, and when.

## Rangers can make new kinds of record

**Why:** you do not need a computer expert to add a new survey or new questions.

**Watch out:** old records keep their old questions. Nothing is lost when a form changes.

## The main store is in Australia

**Why:** your records stay in Australia (Sydney).

---

### For your IT helper

- **Offline first:** every save writes to IndexedDB first, and sync runs separately. The trade-off is more complex sync and conflict code.
- **Installable web app instead of a native app:** no App Store fees or review. Safari may clear the site's storage after weeks of no use, which is why the app should go on the home screen.
- **Own API instead of the Supabase API:** the rules live in one tested place, and the database can move to any Postgres host.
- **Own login instead of Supabase Auth:** fits accounts made by an administrator, users without email, and long offline use. Lockout was removed at the client's request.
- **IDs made on the device:** records made offline need a fixed ID straight away, and uploading twice is safe.
- **Conflicts:** the last edit wins and the losing edit is kept and flagged. No automatic merging.
- **Common fields as columns, activity fields as JSON:** new forms need no database change. Forms are versioned and never edited in place.
- **Soft delete only.** History can only be added to, never changed (enforced by a database trigger).
- **Vercel and Supabase free plans:** no servers to look after. The free Supabase plan has no backups, hence the nightly CI backup. It also pauses projects that aren't used.
