# Database backups

How the **prod database** `bel-events-db` is backed up: what, where, how often, and how to make an extra backup.
Feature: [007 backup DB](../features/007-backup-db/). The dev database on the Mac isn't backed up: it can be rebuilt.

**Set up in Coolify and Cloudflare**: to do 🔲 (the owner's steps of
[tasks 1 and 2](../features/007-backup-db/tasks.md)). Until then nothing below runs yet.

## In short

```
every night, 03:00
Coolify ──pg_dump──▶ bel-events-db ──▶ backup file on the VPS ── keep 7 days
                                         ├──upload──▶ Cloudflare R2, EU ── keep 30 days
                                         └──failure──▶ e-mail to the owner
```

| | |
|---|---|
| Who does it | Coolify's scheduled backups: no code of ours |
| How often | every night at 03:00, in the server's time zone (`0 3 * * *`: minute 0, hour 3, every day) |
| What | the whole database `bel_events`, structure and rows, in one compressed `.dmp` file |
| Copy 1 | on the VPS, under `/data/coolify/backups/databases/`, kept 7 days |
| Copy 2 | Cloudflare R2, private bucket `bel-events-backups`, EU jurisdiction, kept 30 days |
| The site meanwhile | stays online |
| Most that can be lost | one day: what was written since the last backup |

- The exact folder and file name of a backup: **Backup path** of its run in Coolify. The names look like
  `pg-dump-bel_events-<unix time>-<id>.dmp`. On R2 the file has the same path, without the first `/`.
- Coolify deletes the old files itself, on both sides, after a new backup succeeded.
- A run is skipped when the database is stopped at 03:00, **without an e-mail**.
- The events can be imported again from the scraped files (`POST /api/events/fetch`). Accounts, likes, marks and
  feedback messages can't: they are the reason for the backups.
- The files hold visitors' personal data (e-mail addresses): the bucket stays private, no backup file goes into git.

## Back up now

An extra backup by hand, made the same way and stored in the same places:

1. Coolify → project `bel-events` → `bel-events-db` → **Backups** → the schedule → **Back up now**.
2. Wait until the run is green, and check that its size isn't 0 bytes.
3. No storage warning on the run: the copy is on R2 too.

When to use it:
- before a deploy with a risky migration (a column or table dropped, data rewritten)
- before changing prod data by hand
- before upgrading PostgreSQL or Coolify, or moving the VPS

Not needed for a normal deploy: last night's backup is enough.

## When the alert e-mail arrives

Coolify sends an e-mail when a backup or its upload fails: at the first failure, then at most once a day while it keeps
failing, and one mail when it works again. A normal successful backup sends nothing. The site itself isn't affected.

| Subject of the mail | What it means | How urgent |
|---|---|---|
| `[ACTION REQUIRED] Database Backup FAILED for …` | no new backup was made, on the VPS or on R2 | fix it today |
| `Backup succeeded locally but the storage upload failed for …` | the file is on the VPS, not on R2 | fix it within a few days: a copy on the VPS alone disappears with it |
| `Backup Storage Connection Error` | Coolify can't reach R2 (can come with the one above) | same |

What to do:

1. Read the reason in the mail, or in Coolify: `bel-events-db` → **Backups** → the schedule → the red (or warning) run.
2. Fix the cause:

   | Reason | Where to look |
   |---|---|
   | disk full (`No space left on device`) | `df -h /` on the VPS; free space in Coolify → the server → Docker clean-up. Don't delete the last good backup. |
   | access refused, wrong key | Cloudflare → R2 → API tokens: is the token still there? If not, make a new one (see "Settings"), put it in Coolify → Storage, "Validate Connection" |
   | bucket not found | the bucket's name, and the endpoint with `.eu` |
   | timeout, connection lost | often temporary: go to step 3 |
   | database or container not found | is `bel-events-db` running? |

3. **Back up now** (see above), and check that the run is green, isn't 0 bytes and has no storage warning.
4. Still failing: no risky migration and no change of prod data by hand until a backup works again.
   - backup failed: the older files stay, the clean-up only runs when a new file was made
   - only the upload failed: the clean-up goes on, so the copies on R2 also disappear one by one, after 30 days

No mail is not a proof: when the VPS or Coolify is down, or Resend refuses the mail, nothing arrives. Look at the list
of runs now and then.

## Settings

Where each setting lives, to check or redo it. The secrets are in the password manager, never in the repo.

| Where | Setting | Value |
|---|---|---|
| Cloudflare → R2 | bucket | `bel-events-backups`, jurisdiction **EU** (can't be changed later), no public access |
| Cloudflare → R2 → API tokens | token | "Object Read & Write", for this bucket only |
| Coolify → Storage | endpoint | `https://<account id>.eu.r2.cloudflarestorage.com` (with `.eu`: the normal endpoint doesn't see an EU bucket) |
| | region | `auto` |
| `bel-events-db` → Backups | frequency | `0 3 * * *` |
| | S3 | on, the R2 storage |
| | days to keep | 7 on the VPS, 30 on R2 |
| | other limits (number of backups, size) | 0 = no limit |
| Resend → API keys | key | one only for Coolify, not the site's: either can be replaced without breaking the other |
| Coolify → Notifications → Email | Resend | on, with that key; the sender on the domain verified in Resend (`…@email.supertoaster.be`) |
| | Backup failure | on: failed backups **and** failed uploads |
| | Backup success | off |

Keep the other limits at 0: Coolify deletes a backup as soon as **one** limit is reached, so a limit of 7 backups would
also count the ones made by hand.

## Concepts

### Two kinds of backup

| | **Logical** (`pg_dump`), what we use | **Physical** (data files + WAL) |
|---|---|---|
| What it is | a file with what is needed to recreate every table and row | a copy of PostgreSQL's own files, plus the WAL (the journal of every change) |
| Restore to | the moment of the backup | any moment, e.g. 14:32, just before a bad delete |
| Other PostgreSQL version | yes, a newer one (dump from 18, restore into 19) | no, same major version |
| Tools | `pg_dump`, `pg_restore` | `pg_basebackup`, pgBackRest, WAL-G |
| Fits | small and medium databases | large databases, or when losing an hour is too much |

Never copy the database's volume folder while PostgreSQL runs: the files are being written, the copy can be corrupt.
`pg_dump` reads one consistent state while the database keeps working.

### How much can be lost, and where the copies are

- **How much data can I afford to lose?** (the "recovery point objective", RPO) One backup a night: a crash at 22:00
  loses the likes of that day. Less loss = more backups, e.g. every 6 hours (`0 */6 * * *`).
- **The 3-2-1 rule**: 3 copies (the live database, the VPS, R2), on 2 kinds of storage, 1 of them somewhere else. A
  copy only on the VPS disappears with the VPS.

### A backup counts only once it has been restored

The file could be cut short or miss a table: a green run only proves that a file was made. The proof is a restore.

### What Coolify runs

The same thing by hand, on the VPS, to understand it (the container's name is in `docker ps`):

```bash
# backup: "custom" format, compressed, read by pg_restore
docker exec <container> pg_dump --format=custom --username bel_events bel_events > backup.dmp

# what's inside? lists the tables and indexes, restores nothing
docker exec -i <container> pg_restore --list < backup.dmp | head
```
