# Database backups

How the **prod database** `bel-events-db` is backed up: what, where, how often, how to make an extra
backup, and how to restore one.
Feature: [007 backup DB](../features/007-backup-db/). The dev database on the Mac isn't backed up: it can be rebuilt.

**Set up in Coolify and Cloudflare**: done ✅ (the owner's steps of
[tasks 1 and 2](../features/007-backup-db/tasks.md)).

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
| What | the whole database `postgres` (Coolify's default name; the app's tables are all in it), structure and rows, in one compressed `.dmp` file |
| Copy 1 | on the VPS, under `/data/coolify/backups/databases/`, kept 7 days |
| Copy 2 | Cloudflare R2, private bucket `bel-events-backups`, EU jurisdiction, kept 30 days |
| The site meanwhile | stays online |
| Most that can be lost | one day: what was written since the last backup |

- Prod's database and user are both `postgres` (Coolify's default), not `bel_events` (the dev names on the Mac). Every
  prod command below uses them.
- The exact folder and file name of a backup: **Backup path** of its run in Coolify. The names look like
  `pg-dump-postgres-<unix time>-<id>.dmp` (PostgreSQL custom format, starts with `PGDMP`). On R2 the file has the same
  path, without the first `/`.
- A `pg-dump-all-….gz` in the same folder was made with "All databases" (the whole server, users and password hashes
  included): never take it to restore. `pg_restore` and `db:pull` can't read it.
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
   | access refused, wrong key | Cloudflare → R2 → API tokens: is the token still there? If not, make a new one (see "Settings"), put it in Coolify → Integrations → Storage, "Validate Connection" |
   | bucket not found | the bucket's name, and the endpoint with `.eu` |
   | timeout, connection lost | often temporary: go to step 3 |
   | database or container not found | is `bel-events-db` running? |

3. **Back up now** (see above), and check that the run is green, isn't 0 bytes and has no storage warning.
4. Still failing: no risky migration and no change of prod data by hand until a backup works again.
   - backup failed: the older files stay, the clean-up only runs when a new file was made
   - only the upload failed: the clean-up goes on, so the copies on R2 also disappear one by one, after 30 days

No mail is not a proof: when the VPS or Coolify is down, or Resend refuses the mail, nothing arrives. Look at the list
of runs now and then.

## Restore

Never automatic: somebody decides, then follows one of these. Read the whole case before starting.

| What happened | Case | The site |
|---|---|---|
| some rows deleted or changed by mistake, the rest is fine | 1: copy the rows back | stays online |
| the database is broken, or most of its data is wrong | 2: restore the whole database | stopped meanwhile |
| the VPS is gone | 3: new VPS | down until the end |

The SQL of cases 1 and 2 was tried on 2026-12-20 in a temporary local database with test rows ✅; case 2's renames with
prod's names (`postgres`, connected to `template1`) on 2026-12-21 in a throwaway PostgreSQL 18 container ✅. A restore of a real backup
from R2 in Coolify: to do 🔲 ([task 4](../features/007-backup-db/tasks.md)).

Where the commands run:
- **VPS**: over SSH. `<db>` = the container name of `bel-events-db`, the host in its "Postgres URL (internal)"
- **database terminal**: Coolify → `bel-events-db` → **Terminal**

### Case 1: some data deleted by mistake

Everything written since the backup stays: the backup is opened **next to** the live database, and only the missing rows
are copied.

1. **Back up now** (see above), in case the repair goes wrong. Choose a backup from **before** the mistake: it can be an
   older one than last night's.
2. VPS: open it as `postgres_check`. `<backup path>`: the **Backup path** of the run in Coolify.
   ```bash
   sudo docker exec <db> createdb -U postgres -T template0 postgres_check
   sudo cat '<backup path>' | sudo docker exec -i <db> pg_restore -U postgres -d postgres_check \
     --no-owner --no-acl --single-transaction --exit-on-error
   ```
   Older than 7 days: only on R2. Download it, then `scp` it to the VPS, and delete both copies afterwards.
3. Database terminal: look at the rows to bring back, e.g. the marks of one user.
   ```bash
   psql -U postgres -d postgres_check -c "SELECT * FROM user_event_marks WHERE user_id = '<id>'"
   ```
4. Same terminal: copy them. `ON CONFLICT DO NOTHING` keeps the rows that still exist as they are now.
   ```bash
   psql -U postgres -d postgres_check \
     -c "\copy (SELECT * FROM user_event_marks WHERE user_id = '<id>') TO '/tmp/rows.csv' CSV"
   psql -U postgres -d postgres -v ON_ERROR_STOP=1 <<'SQL'
   BEGIN;
   CREATE TEMP TABLE back (LIKE user_event_marks);
   \copy back FROM '/tmp/rows.csv' CSV
   INSERT INTO user_event_marks SELECT * FROM back ON CONFLICT DO NOTHING;
   COMMIT;
   SQL
   ```
   - a deleted user: first the row of `users`, then `user_event_marks` and `user_artist_reactions`
   - `artists` and `feedback_messages` have a generated `id`: write `INSERT INTO … OVERRIDING SYSTEM VALUE SELECT …`
   - rows that were **changed**, not deleted: an `UPDATE … FROM back` instead of the `INSERT`
   - an error about the number of columns: a migration changed the table since the backup, name the columns
5. Check on the site, then clean up: `rm /tmp/rows.csv` and `dropdb -U postgres --force postgres_check`.

### Case 2: the database is broken

The whole database goes back to the moment of the backup. The broken one is kept next to it, under another name, until
all is well.

1. **Stop the app**: Coolify → `bel-events-app` → **Stop**. Don't push to GitHub until step 5: a deploy starts it again.
2. **Back up the current state**: "Back up now". It fails because the database is too damaged? Go on.
3. **Restore**:
   - database terminal: put the broken database aside and create an empty one. Connected to `template1`: PostgreSQL
     can't rename the database you are connected to
     ```bash
     psql -U postgres -d template1 -v ON_ERROR_STOP=1 <<'SQL'
     BEGIN;
     SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'postgres';
     ALTER DATABASE postgres RENAME TO postgres_broken;
     COMMIT;
     CREATE DATABASE postgres TEMPLATE template0;
     SQL
     ```
   - Coolify → `bel-events-db` → **Backups** → **Import backup** → **File**: the **Backup path** of the last good run →
     **Check file**. Or **Storage**: the R2 storage, with the file's path in the bucket
   - leave "Replace objects that already exist" and "Keep owners and privileges" **off**: the database is empty. Start
     the restore, and wait until it finishes without an error
   - PostgreSQL itself doesn't start any more: create a new PostgreSQL 18 resource (same database and user), import the
     backup there, put its internal URL in the app's `DATABASE_URL`, and add its backup schedule again ("Settings")
4. **Delete again the accounts deleted since the backup**: the restore brought them back. While the app is still stopped,
   in the database terminal, list the accounts that the broken database no longer had:
   ```bash
   psql -U postgres -d postgres_broken -c "\copy (SELECT id FROM users) TO '/tmp/users-now.csv' CSV"
   psql -U postgres -d postgres -v ON_ERROR_STOP=1 <<'SQL'
   CREATE TEMP TABLE now_users (id text);
   \copy now_users FROM '/tmp/users-now.csv' CSV
   SELECT id, email, created_at FROM users WHERE id NOT IN (SELECT id FROM now_users);
   SQL
   ```
   ⚠️ Read the list first: accounts lost **in the accident** are in it too, and those must stay. Then delete the ones whose
   owner asked for it (their marks and reactions go with them):
   ```bash
   psql -U postgres -d postgres -c "DELETE FROM users WHERE id IN ('<id>', '<id>')"
   rm /tmp/users-now.csv
   ```
   The broken database can't be read: use the deletion requests received since the backup.
5. **Start the app**: `bel-events-app` → **Deploy**. It applies the migrations newer than the backup. A migration caused
   the problem? Fix it in the code first, otherwise it does the same damage again.
6. **Import the events** that came since the backup:
   ```bash
   curl -s -X POST https://bel-events.supertoaster.be/api/events/fetch -H "Authorization: Bearer <EVENTS_FETCH_TOKEN>"
   ```
7. Check: `/api/health` says `ok`, the site shows events, you can log in, and the counts look right ("Compare the
   counts"). Then "Back up now".
8. After a few days: `dropdb -U postgres --force postgres_broken`. It holds personal data, don't forget it.

Not good? Go back to the broken database, with the app stopped:
```bash
psql -U postgres -d template1 -v ON_ERROR_STOP=1 <<'SQL'
BEGIN;
SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname IN ('postgres', 'postgres_broken');
ALTER DATABASE postgres RENAME TO postgres_restored;
ALTER DATABASE postgres_broken RENAME TO postgres;
COMMIT;
SQL
```

What else goes back in time: marks, reactions and accounts made since the backup are lost; deleted feedback messages, and
the sessions and AI apps that were disconnected since, are back.

### Case 3: the VPS is gone

What you need, all of it outside the VPS:

| What | Where |
|---|---|
| the latest backups of `bel-events-db`, Umami and Coolify | R2 bucket `bel-events-backups` (log in to Cloudflare, download the files) |
| Coolify's `APP_KEY` | password manager. Without it, the passwords and keys in Coolify's backup can't be read |
| Coolify's version | [project-documentation.md](../project-documentation.md), "Hosting" |
| the code | GitHub |

Coolify's backup brings back the projects, the resources, their environment variables and the backup schedules, **not** the
data of the databases: each one is restored from its own file.

1. **New VPS**, with your SSH key. At OVH, change the DNS `A` records to its IP address (`bel-events`,
   `umami-analytics`, Coolify's own address, and the other sites of the VPS).
2. **Install Coolify**, the same version as before, and check that its page opens:
   ```bash
   curl -fsSL https://cdn.coollabs.io/coolify/install.sh | sudo bash -s <version>
   ```
3. **Restore Coolify** ([its guide](https://coolify.io/docs/core/backup-and-recovery/instance-restore)). Copy its backup file
   to the VPS, then:
   ```bash
   sudo docker stop coolify coolify-redis       # older versions: coolify-realtime too. coolify-db keeps running
   sudo nano /data/coolify/source/.env          # replace only the APP_KEY line, with the saved one
   sudo cat '<file>' | sudo docker exec -i coolify-db pg_restore --clean --if-exists --exit-on-error \
     --no-acl --no-owner --username=coolify --dbname=coolify
   sudo sh -c 'rm -f /data/coolify/ssh/keys/*'  # the new installation's keys
   curl -fsSL https://cdn.coollabs.io/coolify/install.sh | sudo bash -s <version>
   ```
4. **Let Coolify log in to the new VPS**: its old private key is in the restored database, the new VPS doesn't know it yet.
   Coolify → **Servers** → `localhost` → **Private Key** → **Copy public key**, add it to `~/.ssh/authorized_keys` of the
   user Coolify logs in with (shown on the server's page), then **Validate** the server. Start its proxy.
5. **bel-events-db**: start it, not the app. It is empty. Import its backup from R2 as in case 2, step 3 (only the
   "Import backup" part).
6. Accounts deleted since the backup: as in case 2, but from the deletion requests received, there is no old database to
   compare with.
7. **Deploy `bel-events-app`**. The folder `/opt/data/shared` is empty: the site shows the events of the backup. Run the
   import (case 2, step 6) once n8n has written new files. n8n and its scrapers have no backup here (separate project).
8. **Umami**: stop Umami itself, keep its database running, import its backup with "Replace objects that already exist"
   **on** (Umami creates its tables at its first start), then start Umami.
9. Check the site as in case 2, step 7. "Back up now" on the three schedules. On the Mac: the new address in `PROD_SSH`.
10. Delete the downloaded backup files from the Mac and the VPS.

### Compare the counts

The same query on both databases, to see whether a restore is complete. Small differences are normal: what was written
since the backup.

```bash
psql -U postgres -d postgres -c "SELECT (SELECT count(*) FROM events) AS events, (SELECT count(*) FROM users) AS users,
  (SELECT count(*) FROM user_event_marks) AS marks, (SELECT count(*) FROM user_artist_reactions) AS reactions"
```

### Try a restore, without touching prod

1. Cloudflare → R2 → `bel-events-backups`: download the latest `pg-dump-postgres-….dmp` (not a `pg-dump-all-….gz`).
2. Coolify → project `bel-events` → **+ New → PostgreSQL**: image `postgres:18-alpine`, database and user `postgres` (Coolify's
   default, as on prod), not public, name `restore-test`. Start it.
3. `restore-test` → **Backups** → **Import backup** → **File**: upload the file, both options off, start the restore.
4. Run the query above in the Terminal of `restore-test` and of `bel-events-db`, and compare.
5. Delete `restore-test` **with its volume**, and the downloaded file (also from the Mac's trash).

## Settings

Where each setting lives, to check or redo it. The secrets are in the password manager, never in the repo.

| Where | Setting | Value |
|---|---|---|
| Cloudflare → R2 | bucket | `bel-events-backups`, jurisdiction **EU** (can't be changed later), no public access |
| Cloudflare → R2 → API tokens | token | "Object Read & Write", for this bucket only |
| Coolify → Integrations → Storage | type, protocol | `S3`, `https` |
| | host | `<account id>.eu.r2.cloudflarestorage.com` (with `.eu`: the host without it doesn't see an EU bucket), port and path empty |
| | bucket, region | `bel-events-backups`, `auto` |
| | path-style URLs | on |
| Umami service → `postgresql` → Backups | database, frequency | `umami`, `15 3 * * *` |
| | S3, days to keep | on, `bel-events-backups`; 7 on the VPS, 30 on R2 |
| Coolify → Settings → Backup | frequency | `30 3 * * *` |
| | S3, days to keep | on, `bel-events-backups`; 7 on the VPS, 30 on R2 |
| password manager | Coolify's `APP_KEY` | from `/data/coolify/source/.env` on the VPS |
| `bel-events-db` → Backups | frequency | `0 3 * * *` |
| | database selection | "Specific databases", `postgres` (not "All databases": its `pg-dump-all-….gz` can't be restored with `pg_restore`) |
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

The file could be cut short or miss a table: a green run only proves that a file was made. The proof is a restore:
"Try a restore, without touching prod".

### What Coolify runs

The same thing by hand, on the VPS, to understand it (the container's name is in `docker ps`):

```bash
# backup: "custom" format, compressed, read by pg_restore
docker exec <container> pg_dump --format=custom --username postgres postgres > backup.dmp

# what's inside? lists the tables and indexes, restores nothing
docker exec -i <container> pg_restore --list < backup.dmp | head
```
