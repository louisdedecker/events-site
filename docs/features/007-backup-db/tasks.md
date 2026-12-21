# Feature 007: backup DB · tasks

Input: [specs.md](specs.md). No new library. Tasks 1, 2 and 4 are mostly done by the owner in Coolify and Cloudflare, guided step by step; task 3 is code.

How `db:pull` works (simplified, the real one: `scripts/db-pull.sh`):

```shellscript
# 1. copy the newest backup file from the VPS (pg-dump-postgres-….dmp) into a temporary folder, removed at the end
#    (trap … EXIT). Or `npm run db:pull -- <file>`: the file given is used as it is, the VPS isn't used
ssh "$PROD_SSH" "sudo cat '$file'" > "$tmp/prod.dmp"

# 2. restore it NEXT TO the dev database, in a new one. Everything or nothing (--single-transaction).
#    --no-owner --no-acl: skip prod's owner (user postgres) and rights: the copy belongs to bel_events
docker compose exec -T db createdb -U bel_events bel_events_pull
docker compose exec -T db pg_restore -U bel_events -d bel_events_pull \
  --no-owner --no-acl --single-transaction --exit-on-error < "$tmp/prod.dmp"

# 3. apply the missing migrations to bel_events_pull

# 4. swap the names: the dev database is only touched here
#    bel_events → bel_events_before_pull, bel_events_pull → bel_events
```

`docker compose exec db` always means the local container: the script has no way to write to prod (M11).

**Order** (decided): the docs and the script of every task first, the script tested on a local backup file. The `(owner)` steps and the STOP steps come after task 5, guided one by one: they stay 🔲 until then and don't block the next task.

## Task 1: automatic backups on the VPS and R2

* Spec: M1, M2, M3, M5

* ✅ (owner) Cloudflare: R2 bucket `bel-events-backups`, jurisdiction **EU** (can't be changed later), private; API token "Object Read & Write" for this bucket only; keys in the password manager (bucket ✅ · token ✅). The token, step by step:

  Use **R2's own token page**, not Cloudflare's general "Create token" page (Policies, Token expiration…): that one gives a "Token value", not the Access Key ID and Secret Access Key that Coolify asks for.

  1. Cloudflare → left menu → **R2 Object Storage** → **Overview** → on the right, under **Account Details**, **API Tokens** → **Manage**.

1. **Create Account API token** (tied to the account, not to your login).

2. Fill it in:

| Field                       | Value                                                                         |
| --------------------------- | ----------------------------------------------------------------------------- |
| Token name                  | `coolify-backups`                                                             |
| Permissions                 | **Object Read & Write**                                                       |
| Specify bucket(s)           | **Apply to specific buckets only** → `bel-events-backups`                     |
| TTL                         | Forever                                                                       |
| Client IP Address Filtering | empty (or the VPS's IP address only, safer, but to change if the VPS changes) |

1. **Create API Token**. The next page shows three values, **only once**: Token value, **Access Key ID**, **Secret Access Key**. Put the last two in the password manager (Coolify needs only those two). The page also shows the S3 endpoint for the **EU** jurisdiction: its host is the one Coolify needs.

2. Lost the secret? Delete the token and make a new one: it can't be shown again.

* ✅ (owner) Coolify → Integrations → Storage → new S3 storage: the bucket's EU host (`<account id>.eu.r2.cloudflarestorage.com`), then "Validate Connection". How, step by step:

  1. **Copy the address from Cloudflare**: R2 → `bel-events-backups` → **Settings** → **S3 API**. It looks like `https://<account id>.eu.r2.cloudflarestorage.com/bel-events-backups`. Coolify wants only the middle part, the host: `<account id>.eu.r2.cloudflarestorage.com`, without `https://` and without `/bel-events-backups`. The `.eu` must be there: the host without `.eu` (the one shown on R2's overview page) can't see a bucket in the EU jurisdiction (error "bucket not found").

  2. **Open the form in Coolify**: left menu → **Integrations** → **Storage** → **+ Add** ("New Storage").

  3. **Fill it in** (the form of Coolify 4.7.9):

| Field                             | Value                                                           |
| --------------------------------- | --------------------------------------------------------------- |
| Type                              | `S3`                                                            |
| Name                              | `bel-events-backups` (only a label)                             |
| Description                       | empty, or "Backups, Cloudflare R2, EU"                          |
| Protocol                          | `https`                                                         |
| Host                              | the host of step 1: `<account id>.eu.r2.cloudflarestorage.com`, **without** `https://` (the Protocol field has it) |
| Port                              | empty (the grey `3000` is only an example; https uses 443)      |
| Path                              | empty                                                           |
| Bucket                            | `bel-events-backups`                                            |
| Region                            | `auto` (R2 has no regions; `us-east-1`, the default, works too) |
| Access Key                        | the token's **Access Key ID** (password manager)                |
| Secret Key                        | the token's **Secret Access Key** (password manager)            |
| Use path-style URLs               | on (the default)                                                |
| Skip TLS certificate verification | off                                                             |

Not the token's "Token value": that one is for Cloudflare's own API, not for S3.

1. Click **Validate Connection & Continue**. Coolify tries the bucket with these keys and saves the storage only if that works: a green message, and the storage is in the list.

2. It fails:

| Error                                                        | Cause                                                                                          |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| bucket not found, `NoSuchBucket`                             | host without `.eu`, or a typo in the bucket's name                                             |
| access denied, `InvalidAccessKeyId`, `SignatureDoesNotMatch` | a key swapped or cut when copying, the Token value used, or a token not applied to this bucket |
| timeout, can't connect                                       | `https://` or `/bel-events-backups` left in Host, a port other than empty or 443               |

* ✅ (owner) Coolify → `bel-events-db` → Backups → add: `0 3 * * *`, the R2 storage on, "Days to keep" 7 on the VPS and 30 on R2, the other limits at 0 (= none)

  What `0 3 * * *` means: it is a **cron expression**, five fields separated by spaces, read left to right:

  | Field | Value | Means |
  |---|---|---|
  | minute | `0` | at minute 0 |
  | hour | `3` | at 3 o'clock (24 h clock) |
  | day of the month | `*` | every day |
  | month | `*` | every month |
  | day of the week | `*` | every day of the week |

  Together: **every day at 03:00**. Other examples: `0 */6 * * *` = every 6 hours (00:00, 06:00, 12:00, 18:00);
  `30 2 * * 1` = Mondays at 02:30. Check one on [crontab.guru](https://crontab.guru/#0_3_*_*_*).

  "S3" in Coolify = the R2 bucket: R2 speaks S3, the protocol of Amazon's storage that most providers copy. In the
  schedule's **S3 storage** section: **S3 storages** → pick `bel-events-backups` (the storage added above), **Local copy**
  → "Keep local backup" (the 7 days on the VPS), then **Enable S3**. **Retention**: local backups 0 / 7 / 0, S3 backups
  0 / 30 / 0 (backups to keep / days to keep / maximum storage; 0 = no limit).
  Top of the schedule's window, **Backup schedule**: **Database selection** → "Specific databases", **Databases to back
  up** → type `postgres` and press Enter: prod's database is `postgres` (Coolify's default, it holds every app table),
  not `bel_events` (the dev name). "All databases" makes one `pg-dump-all-….gz` of the whole server (users and password
  hashes included), which `db:pull` and `pg_restore` can't use: the file must be `pg-dump-postgres-….dmp`.

  Check after saving: close the schedule, open it again. The days to keep go back to 0 and the button still says
  **Enable S3** when the change wasn't saved (0 days = kept forever, never cleaned up).

  03:00 in which time zone: the server's, set in Coolify → **Servers** → `localhost` → **Server Timezone**. If it is
  `UTC`, the backup runs at 04:00 in Belgium in winter and 05:00 in summer: also fine, the site is quiet then.


* ✅ `docs/database/backups.md`: how it works, where, how often, "Back up now" and when to use it; takes over the concepts of the old `postgresql backups on coolify.md`, which is removed, its links updated; line in `docs/database/README.md`

* ✅ `docs/project-documentation.md`: the backups under Hosting

* ✅ once the owner's steps are done: remove "to do 🔲" in `docs/database/backups.md` and "not switched on yet 🔲" in `docs/project-documentation.md`

* **STOP**:

  * ✅ "Back up now": the run is green, the file isn't 0 bytes

  * ✅ the same file is in the bucket (Cloudflare dashboard)

  * 🔲 the next day: the run of 03:00 is in the list

  * ✅ note the folder of the files ("Backup path" of a run): task 3 needs it (in `PROD_BACKUP_DIR` in `.env.local`)

* ⏱️ Agent time: 2 min

## Task 2: alert by e-mail

* Spec: M4

* ✅ (owner) Coolify → Notifications → Email: Resend, with its own API key, "Backup failure" on, "Backup success" off

* ✅ `docs/database/backups.md`: what to do when the mail arrives

* **STOP**:

  * ✅ "Send test" arrives in the inbox

  * 🔲 a temporary second schedule to a storage with a wrong key → "Back up now" → the failure mail arrives; remove both (Coolify refuses to save a wrong key: save a second storage with a temporary Cloudflare token, then delete that token. Expected mail: "Backup succeeded locally but the storage upload failed")

* ⏱️ Agent time: 2 min

## Task 3: `npm run db:pull`

* Spec: M6–M11, §Screens

* ✅ check first, read-only: SSH to the VPS works, `sudo` there asks no password, where the newest file is (login ✅ · `sudo` without a password ✅ · backup files there, `pg-dump-postgres-….dmp`, checked by the owner on 2026-12-21, their folder in `PROD_BACKUP_DIR` in `.env.local` ✅)

* ✅ `scripts/db-pull.sh`: the 4 steps above, the messages of the spec, temporary file and database removed on every exit

* ✅ `PROD_SSH` and `PROD_BACKUP_DIR` in `.env.example` (empty) and `.env.local`; `db:pull` in `package.json`

* ✅ docs: `docs/database/local-database.md` (use, way back to `bel_events_before_pull`, removing the prod data), `docs/project-documentation.md` (command)

* ✅ prod's database and user are `postgres` (Coolify's default): the script takes only `pg-dump-postgres-*.dmp` on the VPS, never a `pg-dump-all-….gz`; the docs say `postgres` wherever prod's database, user or file name is given (`backups.md`, `README.md`, `local-database.md`, `project-documentation.md`, `specs.md`, task 1, `CLAUDE.md`)

* ✅ `npm run db:pull -- <file>`: import a backup file already downloaded (Coolify or R2), without the VPS: its date and the 26 h warning, a file that doesn't start with `PGDMP` refused before any database is touched, the same restore → migrations → swap (M9, M10, M11), the file never deleted and a reminder to delete it; docs in `local-database.md`

* **STOP**:

  * ✅ `npm run db:pull`, restart `npm run dev`: the events of prod are there

  * ✅ (checked: counts, 1077 events · 2 users · 727 marks, as on prod) the number of rows in `users` and `user_event_marks` is the one of the backup

  * ✅ (checked: none in Downloads or the temporary folders) no `.dmp` file left on the Mac

  * 🔲 `npm run db:pull -- <a pg-dump-postgres-….dmp downloaded from Coolify or R2>`: its date is shown, the same result as from the VPS, the file is still there; then delete it (trash included)

  * ✅ (checked: `db:pull` on local files) a `pg-dump-all-….gz` given: refused with a clear message, no database touched; on the (stand-in) VPS a newer `pg-dump-all-….gz` is ignored, the newest `pg-dump-postgres-….dmp` taken

  * ✅ log in through Mailpit with your prod address: your likes of prod are there

  * ✅ (checked: `db:pull` on a local backup file) a damaged backup file (cut in half): error message, the dev database is unchanged, no `bel_events_pull` left

  * ✅ (checked: commands run as documented, after a local import) go back to `bel_events_before_pull` with the documented commands

* ⏱️ Agent time: 4 min (+ 5 min fix)

## Task 4: restore for real, and the rest of the VPS

* Spec: M12, M13, M14

* ✅ restore procedure in `docs/database/backups.md`: stop the app → back up the current state → restore → start the app → delete again the accounts deleted since → `POST /api/events/fetch`; plus the "VPS gone" case (new VPS, Coolify with the saved `APP_KEY`, databases from R2)

* ✅ (owner) Umami's database: daily backup, R2, 7 / 30 days

  How, step by step (the same window as `bel-events-db`'s schedule, task 1):
  1. Coolify → project of Umami → the Umami **service** → its database part, **`postgresql`** (not `umami`, the app) →
     **Backups** → **+ Add**.
  2. **Backup schedule**:

     | Field | Value |
     |---|---|
     | Database selection | Specific databases |
     | Databases to back up | type `umami`, press **Enter** (it becomes a tag). Checked on the VPS on 2026-12-21: `umami` holds Umami's data (133 MB); the other database there, `postgres`, is PostgreSQL's empty default (7.5 MB), not needed. Left empty, Coolify takes the one in the container's `POSTGRES_DB`, also `umami`: typing it is clearer |
     | Frequency | `15 3 * * *` (03:15: a quarter of an hour after `bel-events-db`, not at the same moment) |
     | Timezone, Timeout | as they are (`UTC`, `3600`) |

  3. **S3 storage**: S3 storages → `bel-events-backups` (the same storage, the files go to their own folder), Local copy
     → "Keep local backup", **Enable S3**.
  4. **Retention**: local 0 / **7** / 0, S3 0 / **30** / 0 (backups to keep / days to keep / maximum storage; 0 = no
     limit).
  5. Save, close, open again: 7, 30, S3 on and `umami` still there? Then **Back up now**: a green run, not 0 bytes, and
     a `pg-dump-umami-….dmp` in the bucket.
  - No **Backups** tab on the service's database? Then Coolify doesn't see it as a database: say so, it needs another way.

* ✅ (owner) Coolify → Settings → Backup: daily, R2, 7 / 30 days; `APP_KEY` (`/data/coolify/source/.env`) in the password manager (backup ✅ · `APP_KEY` ✅)

  Coolify's own database: its projects, resources, settings, environment variables and backup schedules (not the data
  of the databases: each has its own backup). Needed to rebuild the VPS (restore case 3 in `docs/database/backups.md`).
  1. Coolify → **Settings** (left menu) → **Backup** tab.
  2. Fill it in:

     | Field | Value |
     |---|---|
     | Backup enabled | on |
     | Frequency | `30 3 * * *` (03:30, after the two others) |
     | S3 | on, storage `bel-events-backups` |
     | Days to keep | **7** locally, **30** on S3; the other limits at 0 |

  3. Save, open again to check, then **Back up now**: a green run, and the file in the bucket.
  4. **`APP_KEY` in the password manager**: Coolify encrypts the passwords and keys it stores with it. Without it, the
     backup of step 3 can't be used on a new VPS. On the VPS, in a terminal (it's a secret: not in a chat, not in the
     repo):
     ```bash
     sudo grep '^APP_KEY=' /data/coolify/source/.env
     ```
     Copy the value after `APP_KEY=` (it starts with `base64:`) into the password manager, entry "Coolify APP_KEY",
     then `clear` the terminal. It never changes, unless Coolify is installed anew.

* **STOP**:

  * 🔲 download a backup from R2, import it in a temporary `postgres:18-alpine` resource in Coolify ("Import backup")

  * 🔲 the counts of `events`, `users`, `user_event_marks` and `user_artist_reactions` match prod, or nearly

  * 🔲 delete the temporary resource and the downloaded file

  * ✅ the first Umami and Coolify backups are in the bucket

* ⏱️ Agent time: 21 min

## Task 5: legal text

* Spec: M15

* ✅ the legal / about page (EN, FR, NL): backups kept 30 days, stored by Cloudflare in the EU, a copy possible on the owner's computer for development; page not built yet → a line in [feature 006's briefing](../006-legal-about-page/briefing.md)

* **STOP**:

  * 🔲 read the text in the three languages (or the line in the briefing)

* ⏱️ Agent time: 1 min

## After the line

* 🔲 S1: (owner) R2 bucket lock of 14 days on the bucket; check that deleting a recent file is refused
