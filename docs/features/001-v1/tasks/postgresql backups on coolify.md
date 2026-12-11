# PostgreSQL backups on Coolify

> **Status: to do later.** Must be done **before the website has its first real user**. The events can always be
> rebuilt from the scraped JSON files (`POST /api/events/fetch`). Users, likes, dislikes and "interested" marks can't.

## High-level overview

Set up automatic nightly backups of the production database `bel-events-db` (created in task 003), with a copy
**off the VPS**, and prove that a backup can actually be restored.

```
every night 03:00
Coolify ──pg_dump──▶ bel-events-db ──▶ backup file on the VPS (/data/coolify/backups/…)  ── keep 7
                                         └──upload──▶ S3 bucket (off-site)            ── keep 30

once a month
S3 / VPS backup ──pg_restore──▶ temporary database resource ──▶ check row counts ──▶ delete it
```

Steps:
1. Understand the concepts (below, ~5 minutes of reading)
2. Create an S3 bucket and add it to Coolify
3. Schedule the backup on `bel-events-db`
4. Run one backup by hand and check it arrived
5. Test a restore
6. Back up what isn't in the database (secrets, Coolify itself)

---

## 1. Concepts

### Two kinds of backup

| | **Logical backup** (`pg_dump`) | **Physical backup** (data files + WAL) |
|---|---|---|
| What it is | a file holding the SQL (or a compressed equivalent) to recreate every table and row | a copy of PostgreSQL's own data files, plus the **WAL** (write-ahead log: the journal of every change) |
| Restore to | the moment the dump was taken | **any moment** ("point-in-time recovery"), e.g. 14:32, just before a bad delete |
| Works across versions | yes (dump from 18, restore into 19) | no, same major version only |
| Tools | `pg_dump` / `pg_restore`, **what Coolify uses** | `pg_basebackup`, pgBackRest, WAL-G |
| Fits | small and medium databases: **us** | large databases, or when losing even an hour of data is unacceptable |

> **Never just copy the volume folder while PostgreSQL is running.** The files are being written, so the copy can be
> corrupt. `pg_dump` reads a consistent snapshot while the database keeps running.

### Two questions that decide the setup

- **How much data can I afford to lose?** (called the **RPO**, "recovery point objective") With one backup a night at
  03:00, a crash at 22:00 loses the likes made that day. Acceptable for this project. If it isn't one day, back up
  every 6 hours (`0 */6 * * *`).
- **Where are the copies?** Follow the **3-2-1 rule**: 3 copies of the data, on 2 different kinds of storage, with
  1 **off-site**. Here: the live database + the backup on the VPS + the backup on S3. A backup kept only on the VPS
  disappears together with the VPS.

### A backup you've never restored is a hope, not a backup

The file could be empty, truncated, or missing a table. The only proof is restoring it (step 5).

---

## 2. Create an S3 bucket and add it to Coolify

1. Pick an S3-compatible provider: **Backblaze B2**, **Cloudflare R2**, **Hetzner Object Storage** or AWS S3. All
   cost cents per month at this size.
2. Create a **private** bucket, e.g. `bel-events-backups`.
3. Create an access key that can **only** access that bucket (not your whole account).
4. Coolify → **S3 Storages** → add: endpoint, bucket, region, key, secret. Coolify tests the connection when you save.
5. Save the key in your password manager.

## 3. Schedule the backup

On the `bel-events-db` resource → **Backups** → add a scheduled backup:

| Setting | Value |
|---|---|
| Frequency | `0 3 * * *` (cron syntax: minute 0, hour 3, every day) |
| S3 | **enabled**, storage from step 2 |
| Retention on the VPS | 7 backups |
| Retention on S3 | 30 backups |

## 4. Run one backup by hand and check it

1. Click **Backup now**.
2. The new backup shows in the list with a size **that isn't zero**.
3. The file is in the S3 bucket (check in the provider's web interface).
4. On the VPS: `sudo ls -lR /data/coolify/backups/` (the exact path may differ slightly in Coolify v4.7.9).

## 5. Test a restore (now, then once a month)

1. In Coolify, create a **temporary** PostgreSQL resource in the same project, **same version** as `bel-events-db`
   (`postgres:18-alpine`), user and database `bel_events`.
2. Restore the latest dump into it, using either:
   - Coolify's import/restore option on that resource (called "Import Backup" or similar), or
   - by hand on the VPS (see the commands in section 7).
3. Compare with production. In both databases' **Terminal** tab:

   ```sql
   select count(*) from events;
   select count(*) from users;
   select count(*) from event_reactions;
   ```

   The numbers should be equal, or close if people used the site since the backup.
4. **Delete** the temporary resource.

Do this on the VPS and not on your Mac: the dump holds users' personal data (e-mail addresses…).

## 6. Back up what isn't in the database

- **Environment variables / secrets** (`EVENTS_FETCH_TOKEN`, the database password, auth secrets): keep a copy in a
  password manager.
- **Coolify itself** (its settings, projects, resources): Coolify → **Settings → Backup** backs up Coolify's own
  database. Send it to S3 too.

---

## 7. The same thing by hand (to understand what Coolify runs)

```bash
# find the database container's name (= the resource uuid)
docker ps --format 'table {{.Names}}\t{{.Image}}' | grep postgres

# backup: -Fc = "custom format", compressed, restored with pg_restore
docker exec <resource-uuid> pg_dump -U bel_events -Fc bel_events > bel-events-$(date +%F).dump

# what's inside? (lists tables, indexes… without restoring anything)
pg_restore --list events-2026-11-28.dump | head

# restore: --clean --if-exists drops each object before recreating it
docker exec -i <resource-uuid> pg_restore -U bel_events -d bel_events --clean --if-exists < bel-events-2026-11-28.dump
```

## What to do in a real incident

Production data is lost or broken (bad migration, accidental delete, dead disk):

1. **Stop the app** in Coolify, so nothing writes while you restore.
2. Restore the last good dump into the production database (step 5, but into `bel-events-db`). If the VPS itself is
   gone: new VPS → Coolify → new PostgreSQL resource → restore the dump **from S3**.
3. Start the app, check the site.
4. Run `POST /api/events/fetch` to bring the events up to date.

---

## Done when

- [ ] S3 bucket created, private, with a key limited to that bucket, added to Coolify
- [ ] Nightly backup scheduled on `bel-events-db`, S3 enabled, retention set
- [ ] One manual backup checked: size isn't zero, present on the VPS **and** in S3
- [ ] One test restore done into a temporary resource, counts compared, resource deleted
- [ ] Secrets in a password manager, Coolify's own backup enabled
- [ ] A monthly reminder to test a restore is in your calendar
