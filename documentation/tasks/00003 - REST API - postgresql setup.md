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
DEV  (Mac)    npm run dev ──DATABASE_URL=localhost:5434──▶ postgres container (docker compose)
PROD (VPS)    Coolify app ──DATABASE_URL=<internal host>:5432──▶ Coolify PostgreSQL resource
                                (private Docker network, not reachable from the internet)
```

---

## Names (working project name: **bel-events**, final name still open: `LATER - project name.md`)

| What | Name |
|---|---|
| Coolify project | `bel-events` (environment `production`) |
| Coolify PostgreSQL resource | `bel-events-db` |
| Database / user (dev and prod) | `bel_events` / `bel_events` |
| Read-only user (A4) | `bel_events_dev_ro` |
| Coolify app resource (task 00008) | `bel-events-app` |

PostgreSQL names use an **underscore** (`bel_events`), the rest a dash (`bel-events`): in SQL a dash in a name
needs double quotes every time (`CREATE ROLE "bel-events"`), an underscore doesn't.

Table names (`events`, `sessions`…), the `/api/events` URL and the `EVENTS_*` variables keep their names: they
describe the data, not the project.

## PostgreSQL basics you'll meet

| Term | Meaning |
|---|---|
| **server / cluster** | the running PostgreSQL process. One server holds several databases |
| **database** | an isolated set of tables. Ours is called `bel_events` |
| **role / user** | a login. Ours is `bel_events` |
| **schema** | a namespace inside a database. We just use the default `public` |
| **`psql`** | the command-line client: `\l` lists databases, `\dt` lists tables, `\d events` describes a table, `\q` quits |
| **migration** | a versioned `.sql` file that changes the structure (create table, add column…). Applied in order, never edited afterwards |

---

## Which tool to look at the data (a GUI, like phpMyAdmin)

phpMyAdmin only works with MySQL. For PostgreSQL there are several GUIs, and they don't all do the same job:

| | Drizzle Studio | pgAdmin 4 | Desktop app (DBeaver / TablePlus) |
|---|---|---|---|
| Setup | none: `npm run db:studio` (part C) | a Docker service | install one app |
| Browse and edit rows | ✅ good | ✅ | ✅ very good |
| SQL editor | basic console | ✅ full, with query plans | ✅ full, with autocomplete |
| Prod over an SSH tunnel | only with a tunnel you start yourself | awkward from Docker | ✅ built in |
| Users and permissions, indexes, `EXPLAIN` | ❌ | ✅ | ✅ |
| Works with other projects and databases | ❌ only this Drizzle project | PostgreSQL only | ✅ any database |
| Feels like phpMyAdmin | a little | ✅ the most | – |

**Drizzle Studio is the quickest, not the best.** Its limits for this project:

- it shows tables the way the Drizzle schema sees them and **hides the SQL**, while the goal here is to learn PostgreSQL
- it only works inside a repo that has `drizzle.config.ts`
- it isn't made for prod: no built-in SSH tunnel, and its grid is editable by default
- its interface loads from `local.drizzle.studio` (your data stays on the Mac, but the page needs internet)

**Decision:**

1. **Main tool: one desktop app**, **DBeaver Community** (free) or **TablePlus**, for both local and prod. Prod is a
   **red, read-only** connection over SSH (A3, A4). One tool to learn, it works for every future project, and it has
   the best SQL editor.
2. **Drizzle Studio as a bonus**: costs nothing, handy for a 10-second check right after a migration or an import.
3. **pgAdmin optional**: only if you want the phpMyAdmin-style web page. The desktop app covers the rest.

Installing and configuring each one, step by step: **task 00010**.

---

## Part A: production database on Coolify

### A0. Several projects on one VPS: one database resource per project

Yes, Coolify can run as many PostgreSQL databases as the VPS's memory allows. There are two ways to organise them:

```
Option 1 (recommended): one PostgreSQL resource per project
  Coolify project "bel_events"  → env production → resource bel-events-db (container, own volume, own backups)
  Coolify project "other-app"    → env production → resource other-app-db  (container, own volume, own backups)

Option 2: one shared PostgreSQL resource, one database + one user per project inside it
  resource shared-db ─┬─ database bel_events (user bel_events)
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

In Coolify: **project `bel-events` → environment `production` → + New → Databases → PostgreSQL**.

| Setting | Value | Why |
|---|---|---|
| Name | `bel-events-db` | |
| Image | `postgres:18-alpine` | same major version as dev. 19.0 came out on 2026-11-19: wait for 19.1+ before upgrading |
| Username | `bel_events` | |
| Password | let Coolify generate it | |
| Initial database | `bel_events` | |
| **Make it publicly available** | **OFF** | the database must never be reachable from the internet |

Start it. On the resource page Coolify shows a **Postgres URL (internal)**, something like:

```
postgres://bel_events:<password>@<resource-uuid>:5432/bel_events
```

The host is the container name. It only resolves **inside the Docker network Coolify uses on that server**, so the
Next.js app (deployed later on the same server) can reach it, and nothing outside can.

### A1b. Check that the data is really stored (PostgreSQL 18+)

Since version 18, the official image keeps its data in `/var/lib/postgresql` instead of
`/var/lib/postgresql/data`. If the storage is mounted on the old path, PostgreSQL still starts, but **with an empty
database that disappears when the container is recreated**. Check it once, before putting any data in:

1. Database resource → **Persistent Storage** tab: the destination path must be `/var/lib/postgresql`.
2. Test it: in the **Terminal** tab run `psql -U bel_events bel_events -c "create table persist_test(x int);"`, then
   **Restart** the resource, then `psql -U bel_events bel_events -c "\dt"`. If `persist_test` is still there, the storage works.
   Clean up with `drop table persist_test;`.

### A2. Backups

Explained and planned in its own task: **`LATER - postgresql backups on coolify.md`** (concepts, S3
off-site copy, scheduled `pg_dump` in Coolify, restore tests). Do it before the website has its first real user.

### A3. Looking inside the prod database (rarely, carefully)

- **Quick look:** Coolify's database page has a **Terminal** tab. Or over SSH:
  `docker exec -it <resource-uuid> psql -U bel_events bel_events`
- **GUI from the Mac (JetBrains Database tool, TablePlus…):** use an **SSH tunnel**. The GUI connects to the VPS over
  SSH, then to the container's internal IP:

  ```bash
  # on the VPS: find the container's IP
  docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' <resource-uuid>
  ```

  In the GUI: SSH host = your VPS, database host = that IP, port 5432. JetBrains and TablePlus have an "SSH tunnel"
  tab for this.

Never use "make it publicly available" just for convenience.

Step by step (apps, settings, pgAdmin for dev): **task 00010**.

### A4. Running `npm run dev` against the hosted database (read-only)

You can point your **local** app at the prod database to browse real data, through the same SSH tunnel as A3. The
local Docker database (part B) stays the default.

```
Mac                                              VPS
npm run dev:remote ──▶ localhost:5433 ══SSH══▶ sshd ──▶ bel-events-db container :5432
npm run dev        ──▶ localhost:5434 ──────▶ local Docker postgres (part B)
```

**1. A read-only user**, created once in the `bel-events-db` Terminal tab. When the Mac points at prod, a test import, a
`drizzle-kit push` or a "like" clicked while testing would change real data. With SELECT rights only, they fail.

```sql
CREATE ROLE bel_events_dev_ro LOGIN PASSWORD '<long random password>';
GRANT CONNECT ON DATABASE bel_events TO bel_events_dev_ro;
GRANT USAGE ON SCHEMA public TO bel_events_dev_ro;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO bel_events_dev_ro;
-- tables created by future migrations get SELECT too:
ALTER DEFAULT PRIVILEGES FOR ROLE bel_events IN SCHEMA public GRANT SELECT ON TABLES TO bel_events_dev_ro;
```

**2. The tunnel** (leave it running in a terminal). Local port **5433**, so it doesn't clash with the local Docker DB on 5434
or Homebrew PostgreSQL on 5432:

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
DATABASE_URL=postgres://bel_events_dev_ro:<password>@localhost:5433/bel_events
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
      POSTGRES_DB: bel_events
      POSTGRES_USER: bel_events
      POSTGRES_PASSWORD: bel_events        # dev only, so a simple password is fine
    ports:
      - "127.0.0.1:5434:5432"          # Mac port 5434 → container port 5432, Mac only
    volumes:
      - db-data:/var/lib/postgresql      # 18+: the parent folder, not .../data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U bel_events -d bel_events"]
      interval: 10s

volumes:
  db-data:
```

> **Why port 5434 on the Mac:** `ports: "<Mac port>:<container port>"`. Inside the container PostgreSQL always
> listens on 5432. On this Mac, 5432 is already taken by a Homebrew PostgreSQL 17 (`brew services list`) and 5433 is
> kept for the prod SSH tunnel (A4), so the Docker DB is published on **5434**. Only `DATABASE_URL` and the GUI need
> to know it.

> `POSTGRES_*` variables are read **only the first time**, when the volume is empty. To start from scratch:
> `docker compose down -v` deletes the volume, and all its data with it.

### B2. Start it and look inside

> Day-to-day use, commands and troubleshooting: **`documentation/database/local-database.md`**.

Install Docker Desktop or OrbStack, then:

```bash
docker compose up -d db                       # start in the background
docker compose ps                             # status should become "healthy"
docker compose exec db psql -U bel_events bel_events  # open psql
```

```sql
SELECT version();
\l
\q
```

GUI: your JetBrains IDE's **Database** tool window → host `localhost`, port `5434`, user / password / database
`bel_events`.

---

## Part C: connecting the app (Drizzle)

> **Status: done on 2026-11-28.** The real files are `src/db/index.ts`, `src/db/schema.ts` (empty until task 00004),
> `drizzle.config.ts` and `src/app/api/health/route.ts`. The samples below match them.

```bash
npm i drizzle-orm pg                       # the ORM + the PostgreSQL driver it uses (runtime)
npm i -D drizzle-kit @types/pg @next/env   # CLI for migrations, pg types, Next's .env loader (dev only)
```

| Package | Role |
|---|---|
| `pg` (node-postgres) | the **driver**: opens TCP connections to PostgreSQL and sends SQL |
| `drizzle-orm` | the **ORM**: builds type-safe SQL from TypeScript (`db.select().from(events)…`) and runs it through `pg` |
| `drizzle-kit` | the **CLI**: `generate` (schema → migration `.sql`), `migrate` (apply them), `studio` |
| `@next/env` | loads `.env*` files like Next.js does, for tools that run **outside** Next.js (drizzle-kit) |

`src/db/index.ts`: **one** connection pool for the whole app:

```ts
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";
import { env } from "@/lib/env";

// A pool keeps a few connections open and reuses them: opening a connection per query is slow.
// globalThis trick: in `next dev`, hot reload re-runs this file; without it we'd leak pools.
const globalForDb = globalThis as unknown as { pool?: Pool };
export const pool = globalForDb.pool ?? createPool();
if (process.env.NODE_ENV !== "production") globalForDb.pool = pool;

function createPool() {
  const p = new Pool({ connectionString: env.databaseUrl, max: 10 });
  // An IDLE connection that dies (database restarted) makes the pool emit "error". Without a listener Node.js
  // treats it as an uncaught exception and the app crashes (found while testing: stopping the DB killed `next dev`).
  p.on("error", (err) => console.error("[db] idle connection error", err.message));
  return p;
}

export const db = drizzle(pool, { schema });
```

`drizzle.config.ts` (repo root):

```ts
import { loadEnvConfig } from "@next/env";
import { defineConfig } from "drizzle-kit";

// drizzle-kit runs outside Next.js, so it doesn't read .env.local by itself:
// loadEnvConfig loads the .env* files exactly like `next dev` does.
loadEnvConfig(process.cwd());

if (!process.env.DATABASE_URL) throw new Error("Missing environment variable DATABASE_URL (see .env.example)");

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",                          // generated migration .sql files, committed to git
  dbCredentials: { url: process.env.DATABASE_URL },
});
```

Without `loadEnvConfig`, `npm run db:migrate` fails with "url is undefined": `.env.local` is a Next.js convention,
not something Node.js reads on its own. On Coolify there is no `.env.local`: the variables are real environment
variables, and `loadEnvConfig` leaves them alone (real variables always win).

`package.json` scripts:

```json
"db:up": "docker compose up -d db",
"db:generate": "drizzle-kit generate",
"db:migrate": "drizzle-kit migrate",
"db:studio": "drizzle-kit studio"
```

Smoke test in `/api/health`:

```ts
import { connection } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { env } from "@/lib/env";

export async function GET() {
  await connection();                        // Next 16: run on every request, not once at build time
  const time = new Date().toISOString();
  const appEnv = env.appEnv;

  try {
    // Drizzle's node-postgres driver returns timestamps as text, not as Date.
    const { rows } = await db.execute<{ now: string }>(sql`select now() as now`);
    return Response.json({ ok: true, env: appEnv, time, db: { ok: true, time: rows[0].now } });
  } catch (error) {
    console.error("health: database unreachable", error);   // details in the server log only
    return Response.json({ ok: false, env: appEnv, time, db: { ok: false } }, { status: 503 });
  }
}
```

Result:

```
database up       → 200 {"ok":true,"env":"development","time":"…","db":{"ok":true,"time":"2026-11-28 08:50:44.63+00"}}
database stopped  → 503 {"ok":false,"env":"development","time":"…","db":{"ok":false}}
```

**503** ("service unavailable") means "the app runs but can't do its job". Coolify's health check (task 00008) and
monitoring can react to it. The error details stay in the server log: they can contain host names.

`src/db/schema.ts` is an empty module for now (`export {};`): `npm run db:generate` says "No schema changes" until
task 00004 adds the tables. `npm run db:migrate` already works: it creates a `drizzle` schema in the database with a
table `__drizzle_migrations`, where Drizzle records which migration files have run. You'll see it in DBeaver.

---

## Part D: dev vs prod, how they are kept apart

### The principle: same code, different configuration

The code never contains `if (prod) connect to X`. Everything that differs between the environments goes in
**environment variables**, and each environment provides its own values. (This is the
"[12-factor app](https://12factor.net/config)" rule.)

| Variable | Dev (Mac) | Prod (Coolify) |
|---|---|---|
| `APP_ENV` | `development` | `production` |
| `DATABASE_URL` | `postgres://bel_events:bel_events@localhost:5434/bel_events` | the **internal** URL from step A1 |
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

- [ ] Prod: Coolify PostgreSQL resource `bel-events-db` in the project's own Coolify project, running and **not public**
- [ ] Backups: see the separate task `LATER - postgresql backups on coolify.md`
- [x] Dev: `npm run db:up` starts a healthy PostgreSQL on the Mac, and you can open it with `psql` and a GUI
- [x] `/api/health` returns the database time and `APP_ENV`
- [x] `.env.example` is committed, `.env.local` is ignored by git
- [ ] You can explain where each environment's `DATABASE_URL` comes from
