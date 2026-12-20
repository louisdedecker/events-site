# Feature 007: backup DB

Part: infrastructure (Coolify, PostgreSQL), dev tools

## What it should do
- Say how I manually back up the prod database.
- Say whether I can import the whole prod database locally, and how, when I need it in my local dev.
- Say how the database is backed up, where, and how often.
- All of this is automatic.

## From the brainstorm
Proposed by Claude Code (I asked it to take the initiative), then decided. Background: the older idea
[postgresql backups on coolify](../001-v1/tasks/postgresql%20backups%20on%20coolify.md), which this feature replaces.

- ✅ **how**: Coolify's own scheduled backups. It runs `pg_dump` inside the database container; the site stays online
- ✅ **how often**: once a night, at 03:00: a crash loses one day of likes and accounts at most
- ✅ **where**: on the VPS (7 days) and on Cloudflare R2, in the EU (30 days). A copy only on the VPS dies with the VPS
- ✅ **alert**: an e-mail from Coolify when a backup or its upload fails, none when all is well
- ✅ **by hand**: the "Back up now" button in Coolify, e.g. before a risky migration
- ✅ **prod data on the Mac**: yes, the whole database, with one command, `npm run db:pull`
  - it takes the latest backup **file**, not the live database: each import also proves that a backup can be restored
  - an exact copy, visitors' personal data included: simpler than replacing it
  - the local database it replaces is kept until the next import
- ✅ **also backed up**: Umami's database and Coolify's own settings, needed to rebuild the VPS
- ✅ **restoring prod** is never automatic: a written procedure, tried once for real in a temporary database

### Approaches
- ✅ Coolify's scheduled backups + R2: nothing to build or host, alerts included; depends on Coolify
- 🔲 our own script in a cron job on the VPS: full control (encryption, names); we'd write and watch the upload, the
  clean-up and the alerts ourselves
- 🔲 continuous backup (WAL-G, pgBackRest): restore to any minute; much more to run, too heavy for this database

## Notes
- The events can be imported again from the scraped files; accounts, likes, marks and feedback messages can't.
- Legal: update the legal / about page (EN, FR, NL) in this feature: backups keep deleted data up to 30 more days, and
  Cloudflare stores them (in the EU);
  a copy can be on the owner's computer for development.
- Analytics: no Umami events, this feature has no web page
