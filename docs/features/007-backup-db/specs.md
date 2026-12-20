# Feature 007: backup DB · specs

Input: [briefing.md](briefing.md). Part: infrastructure (Coolify, PostgreSQL), dev tools.

## Goal
- The owner never loses more than one day of accounts, likes, marks and feedback messages, even if the VPS is gone.
- Backups run, get cleaned up and report their failures without anyone thinking about it.
- The owner can have the prod data on their Mac with one command.

```
every night, 03:00
Coolify ──pg_dump──▶ bel-events-db ──▶ backup file on the VPS ── keep 7 days
                                         ├──upload──▶ Cloudflare R2, EU ── keep 30 days
                                         ├──failure──▶ e-mail to the owner
                                         └──npm run db:pull──▶ Mac: restore, migrate, swap with the dev database
```

## Principles
- **Automatic**: scheduling, upload, clean-up and alerts need no action. By hand: an extra backup, an import on the
  Mac, a restore of prod.
- **3-2-1**: three copies (live, VPS, R2), two kinds of storage, one off the VPS.
- **A backup counts only once it has been restored.**
- The prod database is never opened to the internet. Nothing on the Mac writes to prod.
- Backups hold visitors' personal data: private bucket, never in git; on the Mac only inside the local Docker
  database, the downloaded file is deleted.
- Secrets live in Coolify and the password manager, never in the repo.

## Requirements

### Must

| # | Feature | Details |
|---|---|---|
| M1 | Scheduled backup | `bel-events-db` is backed up every night at 03:00 (server time) while the site stays online. |
| M2 | Copy off the VPS | Each backup is also sent to a private Cloudflare R2 bucket created in the EU jurisdiction. Its key only gives access to this bucket. |
| M3 | Clean-up | Backups older than 7 days on the VPS and 30 days on R2 are deleted automatically. |
| M4 | Alert | A failed backup or upload sends the owner an e-mail. A successful one sends nothing. |
| M5 | Manual backup | "Back up now" in Coolify makes the same backup in the same places. Documented, with when to use it: before a risky migration or a manual change of the data. |
| M6 | Import on the Mac | `npm run db:pull` replaces the dev database with the latest prod backup on the VPS: every table, then the migrations prod doesn't have yet. `npm run db:pull -- <file>` does the same with a backup file already downloaded (from Coolify or R2), without the VPS; a file that isn't a PostgreSQL custom-format backup (e.g. a `pg-dump-all-….gz`) is refused before any database is touched, and the file itself is never deleted. |
| M7 | Says what it took | The command shows the backup's date (a file given: the unix time in its name, otherwise its modification date), and warns when it is more than 26 hours old (= a scheduled backup is missing). |
| M8 | Exact copy | The data is the same as in the backup, visitors' personal data included. The command reminds of it (and, with a file given, to delete that file, trash included), and the docs say how to remove it from the Mac (reset of the dev database). |
| M9 | A failed import changes nothing | Connection lost, damaged file, full disk…: the dev database stays as it was, and the temporary files and database are removed. |
| M10 | Way back | The replaced dev database is kept as `bel_events_before_pull` until the next import. The way back to it is documented. |
| M11 | Local only | `db:pull` can only write to the project's local Docker database, whatever `DATABASE_URL` says. |
| M12 | Restore procedure | A step-by-step document for three cases: data deleted by mistake, broken database, VPS gone. |
| M13 | Restore tried once | A backup downloaded **from R2** is restored into a temporary Coolify database, its row counts are compared with prod, then it is deleted. |
| M14 | The rest of the VPS | Umami's database and Coolify's own settings are backed up once a day to the same bucket, with the same retention. Coolify's `APP_KEY`, without which its backup is unusable, is in the password manager. |
| M15 | Legal | The legal / about page says, in EN / FR / NL, that deleted data stays in the backups for up to 30 days, that Cloudflare stores them in the EU, and that the owner can have a copy on their computer for development. Feature 006 builds that page: if it isn't there yet, this goes into its briefing. |

No analytics: this feature has no web page.

### Should

| # | Feature | Details |
|---|---|---|
| S1 | Protected backups | Files on R2 can't be deleted or overwritten during their first 14 days, even with Coolify's key (R2 "bucket lock"): someone who takes over the VPS can't erase them. |

## Screens
None: Coolify's own screens and a command in the terminal. What `db:pull` prints:
```
Latest prod backup: 2026-12-21 03:00 (11 h ago)
Restoring… migrating…
Done: 892 events, 14 users. Previous database kept as bel_events_before_pull.
This copy holds visitors' real data: don't share it. Restart npm run dev.
```
- **Messages**:
  - old backup: "⚠️ This backup is 35 h old: a scheduled backup is missing, check Coolify."
  - no file: "No backup found on the VPS."
  - a file given: "Backup file: <date> (N h ago)" instead of "Latest prod backup", and at the end "<file> holds visitors'
    real data too: delete it now (and empty the trash)."
  - a file given that isn't a custom-format backup: "<file> isn't a backup of one database (PostgreSQL custom format,
    pg-dump-postgres-….dmp): nothing was imported."
  - local database stopped: "The local database isn't running: npm run db:up"
  - any failure: what failed, then "Your dev database was not changed."

## Data
- No new table, no change to the prod database.
- A backup = one PostgreSQL "custom format" file: structure and rows of the whole database, compressed. Prod's database
  and user are `postgres` (Coolify's default): the files are `pg-dump-postgres-<unix time>-<id>.dmp`. The copy on the Mac
  keeps the dev names (`bel_events`).

## Limits and edge cases
- Up to one day of data can be lost (the time since the last backup). The events come back with an import.
- Real addresses on the Mac: the dev app sends its mails to Mailpit, so none can reach a visitor. This holds as long as
  `SMTP_HOST` in `.env.local` stays `localhost`.
- An account deleted on prod stays in the local copy, and in `bel_events_before_pull`, until the next imports.
- A restore brings back accounts deleted since the backup: they are deleted again (in the procedure).
- A backup that keeps failing sends at most one e-mail a day, and one when it works again.
- VPS or Coolify completely down: no alert e-mail, but the site is down too.
- Database stopped at 03:00: the run is skipped without an e-mail; `db:pull` warns that the backup is old (M7).
- After `db:pull`, the dev login is gone: log in again through Mailpit, with the prod address to get its likes.

## Open questions
None.

## Later
- Replacing visitors' personal data during the import.
- An automatic monthly restore test (today: each `db:pull` proves it).
- A check from outside the VPS that backups still arrive.
- Backups of n8n and its scrapers (a separate project).

# Status
- specs · approved ✅
- M6–M11 (`db:pull`, from the VPS or from a downloaded file) · built ✅ · tested on a real prod backup 🔲 · task 3
- M12 (restore procedure) · written ✅ · tried on a real backup (M13) 🔲 · task 4
- M15 (legal) · in feature 006's briefing ✅ · on the page itself 🔲 · task 5, then feature 006
- M1–M5, M13, M14, S1 · not built 🔲 · tasks 1, 2, 4
