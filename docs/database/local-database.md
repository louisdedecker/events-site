# Local development database (Docker)

How the **dev** PostgreSQL of bel-events runs on the Mac, and how to use it day to day.
Setup decisions and the prod database: task 003 (`../tasks/003 - 🔲 - REST API - postgresql setup.md`).

| | |
|---|---|
| Software | PostgreSQL **18** (`postgres:18-alpine`), in a Docker container |
| Defined in | `docker-compose.yml` (repo root, committed, **dev only**: Coolify ignores it) |
| Address | `localhost:5434` |
| Database / user / password | `bel_events` / `bel_events` / `bel_events` |
| `DATABASE_URL` (`.env.local`) | `postgres://bel_events:bel_events@localhost:5434/bel_events` |
| Data stored in | Docker volume `20261127events-site_db-data` |

---

## 1. What `docker-compose.yml` is

A **recipe**: it describes the containers the project needs. The file does nothing by itself. The `docker compose`
command reads it and creates or starts the containers. There is one service, `db`:

```yaml
services:
  db:
    image: postgres:18-alpine
    restart: unless-stopped
    environment:
      POSTGRES_DB: bel_events
      POSTGRES_USER: bel_events
      POSTGRES_PASSWORD: bel_events
    ports:
      - "127.0.0.1:5434:5432"
    volumes:
      - db-data:/var/lib/postgresql
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U bel_events -d bel_events"]
      interval: 10s

volumes:
  db-data:
```

| Line | Meaning |
|---|---|
| `image: postgres:18-alpine` | which software to run: official PostgreSQL 18 image (Alpine Linux = small), downloaded from Docker Hub the first time |
| `restart: unless-stopped` | Docker starts it again automatically (when Docker Desktop starts), unless you stopped it yourself |
| `environment: POSTGRES_…` | creates the database, user and password **on the first start only** (empty volume) |
| `ports: "127.0.0.1:5434:5432"` | `<Mac address>:<Mac port>:<container port>`. PostgreSQL listens on 5432 inside the container; the Mac reaches it on `localhost:5434`. `127.0.0.1` = only this Mac, not the local network |
| `volumes: db-data:/var/lib/postgresql` | the data lives in a Docker **volume**, outside the container: it survives stops, restarts and even deleting the container |
| `healthcheck` | every 10 s Docker asks PostgreSQL "do you accept connections?"; the answer is the `healthy` status |

```
docker-compose.yml ──(docker compose up -d db)──▶ container "db"  (PostgreSQL 18)
                                                     └─ data in the volume "db-data"
```

Container vs image vs volume:

| Term | Meaning |
|---|---|
| **image** | the packaged software (`postgres:18-alpine`), read-only, like an installer |
| **container** | a running copy of an image. Can be deleted and recreated at any time |
| **volume** | storage managed by Docker, attached to the container. **This is where your data is** |

## 2. Ports on this Mac

```
localhost:5432 → Homebrew PostgreSQL 17   (installed before this project, not ours)
localhost:5433 → kept free for the SSH tunnel to the prod database (task 003 A4)
localhost:5434 → Docker PostgreSQL 18      ← bel-events dev database
```

Connecting to 5432 by mistake lands you in the Homebrew database: if a table "disappears", check the port first.

## 3. Daily use

Thanks to `restart: unless-stopped` there is almost nothing to do:

1. Docker Desktop is running (whale icon in the menu bar).
2. The database starts by itself. Work as usual: `npm run dev`, DBeaver.

You only edit `docker-compose.yml` to change the setup itself (e.g. adding pgAdmin, task 010).

### Is it running?

- **Docker Desktop → Containers**: `20261127events-site` → `db-1` with a green dot (start / stop buttons there too)
- **Terminal**, in the project folder: `docker compose ps` → `Up … (healthy)`
- **DBeaver**: the connection opens

### Commands (run them in the project folder)

| Command | Effect |
|---|---|
| `docker compose up -d db` | start (creates the container the first time). `-d` = in the background |
| `docker compose ps` | status |
| `docker compose logs -f db` | follow PostgreSQL's log (`Ctrl+C` to quit) |
| `docker compose stop db` | stop, data kept. Stays stopped until you start it again |
| `docker compose restart db` | restart |
| `docker compose exec db psql -U bel_events bel_events` | SQL prompt in the terminal (`\dt` tables, `\q` quit) |
| `docker compose down` | delete the container, **data kept** in the volume |
| `docker compose down -v` | ⚠️ delete the container **and the volume: all data is lost** |

## 4. Connecting a GUI (DBeaver, Drizzle Studio)

### DBeaver

**Database → New Database Connection → PostgreSQL**:

| Field | Value |
|---|---|
| Host | `localhost` |
| Port | **`5434`** |
| Database | `bel_events` |
| Username / Password | `bel_events` / `bel_events` |

**Test Connection** (download the driver the first time) → **Finish**. Name it `bel-events (local)`.
Why DBeaver and not Drizzle Studio or pgAdmin: task 003, section "Which tool to look at the data".

### Drizzle Studio (quick look, nothing to install)

```bash
npm run db:up        # local Postgres running (skip if it already is)
npm run db:studio    # = drizzle-kit studio
```

It prints a URL: open **`https://local.drizzle.studio`** in the browser. The page is served from drizzle.studio, but
it talks to a small server running on your Mac, so your data stays on your machine. Keep the terminal open while you
use it, `Ctrl+C` to stop.

How it knows what to connect to: `drizzle-kit` reads `drizzle.config.ts`, which loads `.env.local` (like `next dev`)
to get `DATABASE_URL`, and reads `src/db/schema.ts` to know the tables and how they relate.

What you can do:
- **browse tables**: pick one in the sidebar; filter, sort, expand JSONB columns (e.g. `sessions.prices`)
- **edit data**: add / change / delete rows, written **straight to the database**: be careful
- **SQL console**: a basic SQL tab for quick queries (no autocomplete)

| Problem | Fix |
|---|---|
| page stays blank / can't connect | Safari and Brave sometimes block an https page from talking to a server on your Mac: use Chrome or Firefox, or turn off Brave Shields for that page |
| `Missing environment variable DATABASE_URL` | `.env.local` is missing or doesn't set `DATABASE_URL` (see `.env.example`) |
| connection refused | the Docker database isn't running: `npm run db:up` |

⚠️ **Local database only.** Studio connects to whatever `DATABASE_URL` points at, and it can edit rows. For prod,
use DBeaver over the SSH tunnel (prod has no read-only user: its user `postgres` can change everything). Comparison with pgAdmin / DBeaver: task 010, step 1.

## 5. Starting from scratch

The `POSTGRES_*` values are only read when the volume is empty. To change them, or to get an empty database:

```bash
docker compose down -v      # ⚠️ deletes all local data
docker compose up -d db     # new empty database with the current settings
```

Then recreate the tables with the migrations (`npm run db:migrate`, see `migrations.md`) and re-import events
(`POST /api/events/fetch`, task 005). This is fine in dev: the local database only holds test data, or a
copy of prod (see the next section).

## Prod data on the Mac (`npm run db:pull`)

Replaces the dev database with a backup of the prod database (made by Coolify, see [backups.md](backups.md)): the newest
one on the VPS, or a backup file you downloaded. Code: `scripts/db-pull.sh`.

Prod's database and user are `postgres` (Coolify's default), its backups `pg-dump-postgres-<unix time>-<id>.dmp`
(PostgreSQL custom format). The copy on the Mac keeps the dev names: database and user `bel_events`.

### Set up once (from the VPS only)

In `.env.local`:

| Variable | Value |
|---|---|
| `PROD_SSH` | the login on the VPS, `user@host`: with an SSH key, and `sudo` there without a password (the backups belong to root) |
| `PROD_BACKUP_DIR` | the folder of the backups on the VPS: **Backup path** of a run in Coolify, without the file name |

### Use it

From the VPS, the newest backup:

```bash
npm run db:pull
```

```
Latest prod backup: 2026-12-21 03:00 (11 h ago)
Restoring… migrating…
Done: 892 events, 14 users. Previous database kept as bel_events_before_pull.
This copy holds visitors' real data: don't share it. Restart npm run dev.
```

From a file you downloaded (Coolify → `bel-events-db` → Backups → a run → download, or Cloudflare → R2 →
`bel-events-backups`); the VPS isn't used, `PROD_SSH` and `PROD_BACKUP_DIR` aren't needed:

```bash
npm run db:pull -- ~/Downloads/pg-dump-postgres-1797818400-abc123.dmp
```

```
Backup file: 2026-12-21 03:00 (11 h ago)
Restoring… migrating…
Done: 892 events, 14 users. Previous database kept as bel_events_before_pull.
This copy holds visitors' real data: don't share it. Restart npm run dev.
/Users/…/Downloads/pg-dump-postgres-1797818400-abc123.dmp holds visitors' real data too: delete it now (and empty the trash).
```

- take a `pg-dump-postgres-….dmp`. A `pg-dump-all-….gz` (a backup of "All databases") is refused before anything is
  touched: it isn't a backup of one database
- the date shown comes from the unix time in the file's name, otherwise from the file's modification date
- your file is only read, never deleted: delete it yourself afterwards, trash included

Then restart `npm run dev` (it keeps the old events in its cache) and log in again through Mailpit
(http://localhost:8025): the dev login was in the replaced database. Use your prod address to get your prod likes.

What it does:

```
VPS: newest .dmp ──ssh──▶ temporary file ──pg_restore──▶ bel_events_pull ──migrations──▶ bel_events_pull
                                                                                              │ swap the names
                                              bel_events ──▶ bel_events_before_pull    bel_events ◀──┘
```

- everything slow or risky happens in `bel_events_pull`, next to the dev database. An error (connection lost, damaged
  file, full disk) or `Ctrl+C` before the swap: the dev database stays as it was
- the temporary file (from the VPS) is deleted at the end, also after an error. A file you gave stays where it is
- a file that isn't in PostgreSQL custom format (first bytes `PGDMP`) is refused before any database is touched
- the migrations prod doesn't have yet are applied to the copy
- it closes the open connections to the dev database (DBeaver, `npm run dev`): PostgreSQL only renames a database that
  nobody uses
- it never writes to prod: on the VPS it only reads files (only `pg-dump-postgres-*.dmp`, never the `pg-dump-all-….gz`),
  and `DATABASE_URL` isn't used
- the time shown is the Mac's; "⚠️ … a scheduled backup is missing" = the backup taken is 26 hours old or more

### Go back to the database from before

The replaced database is kept as `bel_events_before_pull`, until the next `db:pull`. To put it back and delete the prod
copy:

```bash
docker compose exec -T db psql -U bel_events -d postgres -v ON_ERROR_STOP=1 <<'SQL'
BEGIN;
SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname IN ('bel_events', 'bel_events_before_pull');
ALTER DATABASE bel_events RENAME TO bel_events_pull;
ALTER DATABASE bel_events_before_pull RENAME TO bel_events;
COMMIT;
SQL
docker compose exec db dropdb -U bel_events --if-exists --force bel_events_pull
```

Then restart `npm run dev`. A migration made since the import: `npm run db:migrate`.

### Remove the prod data from the Mac

The copy holds visitors' real e-mail addresses: don't share it, and remove it when you no longer need it.

- after one `db:pull`: go back, as above. The prod copy is deleted
- after several: `bel_events_before_pull` is a prod copy too. Reset everything: "5. Starting from scratch"

While the copy is there, keep `SMTP_HOST=localhost` in `.env.local`: the mails of the dev app then only reach Mailpit,
never a visitor.

## 6. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `Cannot connect to the Docker daemon` | Docker Desktop isn't running: open it and wait for the whale icon to stop moving |
| `port is already allocated` / `address already in use` | something else uses 5434: `lsof -nP -iTCP:5434 -sTCP:LISTEN` shows what |
| `password authentication failed` | wrong port (5432 = Homebrew), or the volume was created with other `POSTGRES_*` values (see §5) |
| `relation "events" does not exist` | the tables aren't created yet: `npm run db:migrate` (see `migrations.md`) |
| status `unhealthy` / container restarting | `docker compose logs db` shows why |

## 7. What you see in DBeaver (the navigator tree)

```
bel_events PostgreSQL@localhost  localhost:5434   ← the connection (server = the Docker container)
└─ Databases
   └─ bel_events                                  ← our database
      ├─ Schemas
      │  ├─ drizzle                               ← Drizzle's bookkeeping
      │  └─ public                                ← our tables (events, users, …)
      ├─ Event Triggers  Publications  Subscriptions  Extensions
      ├─ Storage  System Info  Roles
├─ Administer   System Info                       ← server level, not per database
DBeaver Sample Database (SQLite)                  ← demo database shipped with DBeaver, unrelated
```

Hierarchy in PostgreSQL: **server → database → schema → table**. One server (the container) can hold several
databases; a database holds several **schemas**, which are just folders (namespaces) for tables. The full name of a
table is `schema.table`, e.g. `public.events`. When you write `events` without a schema, PostgreSQL looks in `public`.

### Schemas (the part that matters)

| Schema | What it is |
|---|---|
| `public` | the default schema every PostgreSQL database has. **Our tables go here**: `venues`, `scrape_files`, `events`, `event_translations`, `sessions` (see `schema.md`) |
| `drizzle` | created by `npm run db:migrate` (drizzle-kit) the first time it runs. Holds one table, `__drizzle_migrations`: one row per migration `.sql` file already applied (hash + the migration's timestamp). That's how Drizzle knows which migrations still need to run (see `migrations.md`). **Never edit it by hand** |

State on 2026-11-28 10:45: `drizzle.__drizzle_migrations` has 2 rows (migrations `0000` and `0001` applied),
`public` holds the 5 tables.

To see the tables: open `public` → **Tables**. If a new table doesn't show up, right-click → **Refresh** (F5):
DBeaver caches the tree.

### The other folders (you can ignore them for this project)

| Folder | What it is | Used here? |
|---|---|---|
| Event Triggers | functions that run on **schema changes** (`CREATE TABLE`, `DROP …`), not on data changes. Not related to our "events" | no |
| Publications / Subscriptions | logical **replication**: copy table changes from one PostgreSQL server to another | no |
| Extensions | add-ons installed in the database (`plpgsql` is there by default; e.g. `pg_trgm` for fuzzy text search, maybe later) | not yet |
| Storage | tablespaces = where on disk the data files live (`pg_default`) | no |
| System Info | read-only statistics/settings of this database | no |
| Roles | users and groups (`bel_events`, `postgres`, built-in `pg_*` roles). Roles belong to the **server**, shared by all its databases | just look |
| Administer (server level) | DBeaver tools: Session Manager (open connections, kill a stuck query), locks, server config | for debugging |
| System Info (server level) | server version, settings | no |

`DBeaver Sample Database (SQLite)` is a demo database DBeaver installs with itself; you can delete that connection.

## Test database (`bel_events_test`)

The same Docker container also holds a second database, **`bel_events_test`**, used only by `npm test`
(see `.env.test`). It's created and migrated automatically by `test/global-setup.ts`, and the integration tests
empty its tables before each test. Your dev data in `bel_events` is never touched by the tests.

In DBeaver you can see it by ticking **Show all databases** on the connection (Main tab). After `docker compose down -v`
it's simply recreated on the next `npm test`.
