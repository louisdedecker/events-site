# 00003 - REST API: PostgreSQL setup (dev on the Mac, prod on Coolify)

## High-level overview

We need **two separate PostgreSQL databases** running the same version:

| | Development | Production |
|---|---|---|
| Where | your Mac, in Docker (`docker compose`) | the VPS, as a **Coolify database resource** |
| Who uses it | `npm run dev` | the Next.js app deployed by Coolify |
| Data | test data, can be wiped at any time | real users' likes, dislikes and attendance: **never wipe it** |
| Config | `.env.local` file (not committed) | environment variables in the Coolify UI |
| Backups | not needed | Coolify scheduled backups |

The app connects through **Drizzle ORM** (see `CLAUDE.md`). The **same code** runs in both places. Only
the configuration changes (see "Dev vs prod" below).

```
DEV  (Mac)    npm run dev ──DATABASE_URL=localhost:5432──▶ postgres container (docker compose)
PROD (VPS)    Coolify app ──DATABASE_URL=<internal host>:5432──▶ Coolify PostgreSQL resource
                                (private Docker network, not reachable from the internet)
```

---

## PostgreSQL basics you'll meet

| Term | Meaning |
|---|---|
| **server / cluster** | the running PostgreSQL process. One server holds several databases |
| **database** | an isolated set of tables. Ours is called `events` |
| **role / user** | a login. Ours is `events` |
| **schema** | a namespace inside a database. We just use the default `public` |
| **`psql`** | the command-line client: `\l` lists databases, `\dt` lists tables, `\d events` describes a table, `\q` quits |
| **migration** | a versioned `.sql` file that changes the structure (create table, add column…). Applied in order, never edited afterwards |

---

## Part A: production database on Coolify

### A0. Several projects on one VPS: one database resource per project

Yes, Coolify can run as many PostgreSQL databases as the VPS's memory allows. There are two ways to organise them:

```
Option 1 (recommended): one PostgreSQL resource per project
  Coolify project "events-site"  → env production → resource events-db     (container, own volume, own backups)
  Coolify project "other-app"    → env production → resource other-app-db  (container, own volume, own backups)

Option 2: one shared PostgreSQL resource, one database + one user per project inside it
  resource shared-db ─┬─ database events     (user events)
                      └─ database other_app  (user other_app)
```

| | Option 1: one resource per project | Option 2: one shared resource |
|---|---|---|
| Isolation | a crash, a bad migration or a full disk in one project doesn't touch the others | one problem affects every project |
| Version | each project upgrades PostgreSQL when it's ready | all projects must upgrade together |
| Backups / restore | per project, from the Coolify UI | one backup holds everything. Restoring one project means restoring its database only, by hand |
| Moving a project to another server | move one resource | extract its database first |
| Memory | ~50–100 MB per idle PostgreSQL container, more under load | paid once |
| Setup | a few clicks in Coolify | `CREATE DATABASE` / `CREATE ROLE` by hand in `psql` |

**Recommendation: option 1.** The extra memory is small next to what isolation buys you, and it's how Coolify is
meant to be used. Consider option 2 only for many tiny hobby projects on a VPS with little memory.

Good to know:
- Each container has its own network, so **every database can listen on port 5432**: there are no port conflicts,
  as long as none is "publicly available".
- Coolify resources are grouped into **projects → environments → resources**. Put each database in the same project
  and environment as the app that uses it, so it's clear what belongs together.
- **Don't reuse** `coolify-db` (Coolify's own database) or n8n's database for an app.
- Watch the VPS memory as you add projects: **Coolify → Servers → your server** shows usage, or `docker stats` on the
  VPS. A database resource also has a **Resource Limits** tab to cap its memory.

### A1. Create the database resource

In Coolify: **your project → environment `production` → + New → Databases → PostgreSQL**.

| Setting | Value | Why |
|---|---|---|
| Name | `events-db` | |
| Image | `postgres:18-alpine` | same major version as dev. 19.0 came out on 2026-11-19: wait for 19.1+ before upgrading |
| Username | `events` | |
| Password | let Coolify generate it | |
| Initial database | `events` | |
| **Make it publicly available** | **OFF** | the database must never be reachable from the internet |

Start it. On the resource page Coolify shows a **Postgres URL (internal)**, something like:

```
postgres://events:<password>@<resource-uuid>:5432/events
```

The host is the container name. It only resolves **inside the Docker network Coolify uses on that server**, so the
Next.js app (deployed later on the same server) can reach it, and nothing outside can.

### A1b. Check that the data is really stored (PostgreSQL 18+)

Since version 18, the official image keeps its data in `/var/lib/postgresql` instead of
`/var/lib/postgresql/data`. If the storage is mounted on the old path, PostgreSQL still starts, but **with an empty
database that disappears when the container is recreated**. Check it once, before putting any data in:

1. Database resource → **Persistent Storage** tab: the destination path must be `/var/lib/postgresql`.
2. Test it: in the **Terminal** tab run `psql -U events events -c "create table persist_test(x int);"`, then
   **Restart** the resource, then `psql -U events events -c "\dt"`. If `persist_test` is still there, the storage works.
   Clean up with `drop table persist_test;`.

### A2. Backups

Explained and planned in its own task: **`LATER - postgresql backups on coolify.md`** (concepts, S3
off-site copy, scheduled `pg_dump` in Coolify, restore tests). Do it before the website has its first real user.

### A3. Looking inside the prod database (rarely, carefully)

- **Quick look:** Coolify's database page has a **Terminal** tab. Or over SSH:
  `docker exec -it <resource-uuid> psql -U events events`
- **GUI from the Mac (JetBrains Database tool, TablePlus…):** use an **SSH tunnel**. The GUI connects to the VPS over
  SSH, then to the container's internal IP:

  ```bash
  # on the VPS: find the container's IP
  docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' <resource-uuid>
  ```

  In the GUI: SSH host = your VPS, database host = that IP, port 5432. JetBrains and TablePlus have an "SSH tunnel"
  tab for this.

Never use "make it publicly available" just for convenience.

### A4. Running `npm run dev` against the hosted database (read-only)

You can point your **local** app at the prod database to browse real data, through the same SSH tunnel as A3. The
local Docker database (part B) stays the default.

```
Mac                                              VPS
npm run dev:remote ──▶ localhost:5433 ══SSH══▶ sshd ──▶ events-db container :5432
npm run dev        ──▶ localhost:5432 ──────▶ local Docker postgres (part B)
```

**1. A read-only user**, created once in the `events-db` Terminal tab. When the Mac points at prod, a test import, a
`drizzle-kit push` or a "like" clicked while testing would change real data. With SELECT rights only, they fail.

```sql
CREATE ROLE events_dev_ro LOGIN PASSWORD '<long random password>';
GRANT CONNECT ON DATABASE events TO events_dev_ro;
GRANT USAGE ON SCHEMA public TO events_dev_ro;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO events_dev_ro;
-- tables created by future migrations get SELECT too:
ALTER DEFAULT PRIVILEGES FOR ROLE events IN SCHEMA public GRANT SELECT ON TABLES TO events_dev_ro;
```

**2. The tunnel** (leave it running in a terminal). Local port **5433**, so it doesn't clash with the local DB on 5432:

```bash
ssh vps "docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}' <resource-uuid>"
ssh -N -L 5433:<container-ip>:5432 vps
```

The container IP can change when the database restarts: if the tunnel stops working, look it up again.

**3. Choosing the database.** Real environment variables override `.env` files, so a second script loads a second
file (`npm i -D dotenv-cli`):

```jsonc
// package.json
"dev":        "next dev",                                   // local Docker DB (.env.local)
"dev:remote": "dotenv -e .env.remote.local -- next dev"     // hosted DB through the tunnel
```

```bash
# .env.remote.local (never committed: .env*.local is in .gitignore)
DATABASE_URL=postgres://events_dev_ro:<password>@localhost:5433/events
```

Rules:

- `dev:remote` is for **reading** (website, `GET /api/events`). Everything that writes (migrations, the import,
  likes, logins) uses `npm run dev` and the local database.
- Migrations reach prod **only** through the deploy pipeline (task 00009), never from the Mac.
- Pages are a bit slower: every query makes a round trip to the VPS.

---

## Part B: development database on the Mac

### B1. `docker-compose.yml` (repo root, **dev only**)

This file is only for your Mac. Coolify doesn't use it: it builds the app from its own settings (task 00008).

```yaml
services:
  db:
    image: postgres:18-alpine          # same as prod
    restart: unless-stopped
    environment:
      POSTGRES_DB: events
      POSTGRES_USER: events
      POSTGRES_PASSWORD: events        # dev only, so a simple password is fine
    ports:
      - "127.0.0.1:5432:5432"          # reachable from the Mac only
    volumes:
      - db-data:/var/lib/postgresql      # 18+: the parent folder, not .../data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U events -d events"]
      interval: 10s

volumes:
  db-data:
```

> `POSTGRES_*` variables are read **only the first time**, when the volume is empty. To start from scratch:
> `docker compose down -v` deletes the volume, and all its data with it.

### B2. Start it and look inside

Install Docker Desktop or OrbStack, then:

```bash
docker compose up -d db                       # start in the background
docker compose ps                             # status should become "healthy"
docker compose exec db psql -U events events  # open psql
```

```sql
SELECT version();
\l
\q
```

GUI: your JetBrains IDE's **Database** tool window → host `localhost`, port `5432`, user / password / database
`events`.

---

## Part C: connecting the app (Drizzle)

```bash
npm i drizzle-orm pg
npm i -D drizzle-kit @types/pg
```

`src/db/index.ts`: **one** connection pool for the whole app:

```ts
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";
import { env } from "@/lib/env";

// A pool keeps a few connections open and reuses them: opening a connection per query is slow.
// globalThis trick: in `next dev`, hot reload re-runs this file; without it we'd leak pools.
const globalForDb = globalThis as unknown as { pool?: Pool };
const pool = globalForDb.pool ?? new Pool({ connectionString: env.databaseUrl, max: 10 });
if (process.env.NODE_ENV !== "production") globalForDb.pool = pool;

export const db = drizzle(pool, { schema });
```

`drizzle.config.ts` (repo root):

```ts
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",                          // generated migration .sql files, committed to git
  dbCredentials: { url: process.env.DATABASE_URL! },
});
```

`package.json` scripts:

```json
"db:up": "docker compose up -d db",
"db:generate": "drizzle-kit generate",
"db:migrate": "drizzle-kit migrate",
"db:studio": "drizzle-kit studio"
```

Smoke test in `/api/health`:

```ts
import { sql } from "drizzle-orm";
import { db } from "@/db";

export async function GET() {
  const { rows } = await db.execute(sql`select now() as now`);
  return Response.json({ ok: true, env: process.env.APP_ENV, dbTime: rows[0].now });
}
```

---

## Part D: dev vs prod, how they are kept apart

### The principle: same code, different configuration

The code never contains `if (prod) connect to X`. Everything that differs between the environments goes in
**environment variables**, and each environment provides its own values. (This is the
"[12-factor app](https://12factor.net/config)" rule.)

| Variable | Dev (Mac) | Prod (Coolify) |
|---|---|---|
| `APP_ENV` | `development` | `production` |
| `DATABASE_URL` | `postgres://events:events@localhost:5432/events` | the **internal** URL from step A1 |
| `EVENTS_DATA_DIR` | `./data/shared` (copied sample files) | `/data/shared` (n8n's volume, task 00008) |
| `EVENTS_FETCH_TOKEN` | any value | long random value (`openssl rand -hex 32`) |
| `NODE_ENV` | set automatically to `development` by `next dev` | set automatically to `production` by `next build` / `next start` |

`NODE_ENV` is managed by Next.js: don't set it yourself. It switches framework behaviour (hot reload, error overlay,
optimisations). `APP_ENV` is **ours**, for when the app itself needs to know where it runs (logs, a "DEV" banner on
the site…). We add it because `NODE_ENV` is always `production` after a build, even on a staging server.

### Where each environment's values live

Next.js loads `.env*` files automatically, in this order (higher wins):

| File | Committed? | Loaded when | Use it for |
|---|---|---|---|
| real environment variables (Coolify UI) | – | always, they override every file | **all prod values and secrets** |
| `.env.local` | **no** | dev and prod builds | your Mac's settings, secrets |
| `.env.development` | yes | `next dev` | dev defaults without secrets (e.g. `APP_ENV=development`) |
| `.env.production` | yes | `next build` / `next start` | prod defaults without secrets |
| `.env` | yes | always | defaults shared by all |

So in practice:
- **On the Mac:** `.env.local` holds `DATABASE_URL`, `EVENTS_FETCH_TOKEN`… It stays on your machine.
- **On Coolify:** app resource → **Environment Variables** tab. Secrets are typed there and never touch git. Mark
  build-time variables ("Build Variable") only for values the build needs. Our server-side variables are read at
  runtime, so they don't need it.
- **In git:** `.env.example` lists every variable with fake values, as documentation.

> **Watch out for `NEXT_PUBLIC_`:** a variable starting with `NEXT_PUBLIC_` is **copied into the JavaScript sent to
> browsers**, and its value is fixed at build time. Never give a secret that prefix.

`src/lib/env.ts` (from task 00002) fails at startup when a variable is missing. A misconfigured prod deploy then crashes
straight away with a clear message, instead of half-working.

### How a database change goes from dev to prod

```
Mac:     edit src/db/schema.ts → npm run db:generate → read drizzle/00xx.sql → npm run db:migrate (dev DB)
         → test → git commit (schema + migration file) → git push
Coolify: deploys the push → runs the migration on the prod DB (task 00008) → starts the new app version
```

Rules:
- **Migrations are the only way the prod structure changes.** Never edit prod tables by hand, and never use
  `drizzle-kit push` (it changes the database without a migration file) against prod.
- A migration file that has already run in prod is **never edited**: write a new one.
- Destructive changes (drop a column…) go in two steps: deploy code that stops using the column, then drop it in a
  later migration.

### Getting realistic data in dev

- **Events:** copy a few JSON files from the VPS to `./data/shared/`, then call your local
  `POST /api/events/fetch`. Your dev DB then holds real events.
- **Users / likes:** create test accounts locally. **Don't copy prod user data to your Mac** unless you really need
  it: it's personal data.

### Optional: a staging environment

Coolify projects can hold several **environments** (`production`, `staging`…). A staging environment would have its
own app and its **own** database, deployed from a `develop` branch. You test there before merging to `main`. It's
not needed at the start: dev + prod is enough for a project this size.

---

## Done when

- [ ] Prod: Coolify PostgreSQL resource `events-db` in the project's own Coolify project, running and **not public**
- [ ] Backups: see the separate task `LATER - postgresql backups on coolify.md`
- [ ] Dev: `npm run db:up` starts a healthy PostgreSQL on the Mac, and you can open it with `psql` and a GUI
- [ ] `/api/health` returns the database time and `APP_ENV`
- [ ] `.env.example` is committed, `.env.local` is ignored by git
- [ ] You can explain where each environment's `DATABASE_URL` comes from
