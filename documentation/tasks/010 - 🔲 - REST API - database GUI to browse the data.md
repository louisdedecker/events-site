# 010 - REST API: a database GUI to browse the data (the "phpMyAdmin" of PostgreSQL)

> Depends on task 003 (PostgreSQL running locally and on Coolify) and task 004 (the tables exist).
> Task 003 sections A3, A4 and B2 already mention GUIs in a few lines; this task explains them properly.

## High-level overview

With MySQL you'd use **phpMyAdmin**: a web page to browse tables, edit rows and run SQL. PostgreSQL has the same kind
of tools. You'll use **three**, each for a different job:

| Tool | What it is | Use it for | Where |
|---|---|---|---|
| **Drizzle Studio** | web page started by `drizzle-kit`, already in our `package.json` (`db:studio`) | quick look at the tables, nothing to install (prod: through the SSH tunnel, step 1b) | dev (+ prod, read-only) |
| **pgAdmin 4** | the official PostgreSQL web admin: the closest thing to phpMyAdmin | browsing, SQL editor, query plans, users / rights | dev (Docker, next to the DB) |
| **A desktop GUI** (DBeaver, TablePlus, JetBrains Database tool…) | an app on the Mac | the **prod** database, through an SSH tunnel, with the read-only user | dev + prod |

```
Mac                                                          VPS (Coolify)
┌──────────────────────────────────────┐
│ Drizzle Studio ─┐                    │
│ pgAdmin (Docker)┼─▶ local Postgres   │
│                 │   (docker compose) │
│ Desktop GUI ────┘                    │
│      └────────────── SSH tunnel ═════╪═══▶ sshd ──▶ bel-events-db container :5432
│ Drizzle Studio (prod, step 1b) ─┘    │
└──────────────────────────────────────┘          (never exposed to the internet)
```

**The one rule:** the prod database is **never** published on the internet just to make a GUI work, and **no pgAdmin
or Adminer runs publicly on the VPS**. phpMyAdmin pages on public servers are among the most attacked URLs on the
web, and pgAdmin pages are too. Prod is reached only over SSH (already set up in task 003 A3/A4).

---

## Step 1. Drizzle Studio (0 minutes: already there)

`drizzle-kit` ships a small web GUI that reads `drizzle.config.ts`, so it knows our schema and our `DATABASE_URL`.

```bash
npm run db:up        # local Postgres running
npm run db:studio    # = drizzle-kit studio
```

It prints a URL (`https://local.drizzle.studio`). The page runs in your browser but talks to a small server on
your Mac: your data doesn't leave the machine.

- ✅ zero install, knows the tables and relations from `src/db/schema.ts`, can edit rows
- ❌ only a basic SQL console (no autocomplete, no query plans), no users / rights management

Good for: "did the import fill `events`?", "what does a `sessions.prices` JSONB value look like?".

### 1b. Drizzle Studio on the prod database (through the SSH tunnel)

Drizzle Studio has no "SSH" setting: it connects to whatever `DATABASE_URL` it gets. So we give it a URL that points
at an **SSH tunnel** (the Mac's port 5433 forwarded to the database on the VPS), with the **read-only user**.

```
Mac                                                          VPS
drizzle-kit studio ──▶ localhost:5433 ══SSH══▶ sshd ──▶ bel-events-db :5432
```

**Prerequisite (both ways):** the read-only user `bel_events_dev_ro` exists (task 003 A4, point 1). Studio is an
editor (rows can be changed in its grid): with SELECT rights only, a wrong click fails instead of changing real data.

Two ways to set it up:

| | Easy way | Better way |
|---|---|---|
| Daily use | 2 commands | 2 commands + an IP lookup when the DB restarted |
| Change on the VPS | the DB gets a port on the VPS's `localhost` | none |
| Install on the Mac | nothing | `dotenv-cli` |
| Password | typed in the command (ends up in the shell history) | in `.env.remote.local`, never typed |

#### Easy way: a fixed port on the VPS, one command

**1. Give the database a fixed address on the VPS (once).** Coolify → `bel-events-db` → **General** →
**Ports Mappings**: `127.0.0.1:5433:5432`, then restart the database.

| Part | Meaning |
|---|---|
| `127.0.0.1` | published on the VPS's own `localhost` **only**, not on the internet |
| `5433` | the port on the VPS |
| `5432` | the port PostgreSQL listens on inside the container |

⚠️ The `127.0.0.1:` prefix is essential: without it Docker publishes the port on every address of the VPS (open to the
internet), and Docker ports **bypass the `ufw` firewall**. Check it on the VPS:

```bash
docker ps --format '{{.Names}} {{.Ports}}' | grep 5433
# must show 127.0.0.1:5433->5432/tcp, never 0.0.0.0:5433->5432/tcp
```

**2. A one-word tunnel (once).** In `~/.ssh/config` on the Mac:

```
Host vps-db
  HostName <your VPS>
  User <your ssh user>
  LocalForward 5433 127.0.0.1:5433
```

`LocalForward 5433 127.0.0.1:5433` = "Mac port 5433 → port 5433 of the VPS's `localhost`", the address from point 1.

**3. Daily use:**

```bash
ssh -N vps-db        # terminal 1: the tunnel (-N = no remote shell, just the forward)

# terminal 2:
DATABASE_URL=postgres://bel_events_dev_ro:<password>@localhost:5433/bel_events npx drizzle-kit studio --port 4984
```

Open <https://local.drizzle.studio?port=4984>. A variable set in front of a command (`VAR=value command`) only
exists for that command, and `loadEnvConfig` in `drizzle.config.ts` never overwrites a variable that is already set:
the prod URL wins over `.env.local`.

#### Better way: nothing published on the VPS, the URL in a file

Nothing changes on the VPS: the tunnel goes straight to the container's internal IP (an address that only exists
inside the VPS), and the password stays in a file instead of your shell history.

**1. Open the tunnel** (leave it running in its own terminal):

```bash
# find the container's internal IP (it can change when the database restarts)
ssh vps "docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}' <resource-uuid>"

# Mac port 5433 → that IP, port 5432
ssh -N -L 5433:<container-ip>:5432 vps
```

`<resource-uuid>` = the container name shown on the `bel-events-db` page in Coolify.

**2. Put the prod URL in its own file**, `.env.remote.local` (never committed: `.env*.local` is in `.gitignore`):

```bash
DATABASE_URL=postgres://bel_events_dev_ro:<password>@localhost:5433/bel_events
```

**3. Start Studio with that file:**

```bash
npm i -D dotenv-cli      # once (also used by `dev:remote`, task 003 A4)
npx dotenv -e .env.remote.local -- drizzle-kit studio --port 4984
```

Then open <https://local.drizzle.studio?port=4984>. Optionally, as a `package.json` script:

```json
"db:studio:remote": "dotenv -e .env.remote.local -- drizzle-kit studio --port 4984"
```

| Point | Explanation |
|---|---|
| `dotenv -e .env.remote.local --` | sets `DATABASE_URL` **before** `drizzle-kit` starts |
| `loadEnvConfig` in `drizzle.config.ts` | loads `.env.local` too, but **never overwrites** a variable that is already set: the prod URL wins |

#### Both ways

| Point | Explanation |
|---|---|
| `--port 4984` | `npm run db:studio` uses the default port 4983: local and prod Studio can be open side by side without mixing them up |
| `localhost:5433` | the Mac end of the tunnel (5432 = Homebrew PostgreSQL, 5434 = local Docker DB) |

Rules:

- **read only**: an edit in the grid must fail with `permission denied`; if it succeeds, you're not using `bel_events_dev_ro`
- **never** run `db:migrate` or `drizzle-kit push` with this URL: migrations reach prod only through the deploy (task 009)
- **never** "Make it publicly available" on the Coolify database to skip the tunnel
- Studio can't connect? Is the tunnel still running? (better way: the container IP may have changed, look it up again)

---

## Step 2. pgAdmin 4 in Docker, next to the dev database (the phpMyAdmin equivalent)

You **don't install pgAdmin on the Mac** with an installer: add it to the existing `docker-compose.yml` (task 003
B1) as a second service. Docker starts it, and it can reach the database by its service name `db`.

### 2a. `docker-compose.yml`: add the `pgadmin` service

```yaml
services:
  db:
    # … unchanged (task 003 B1) …

  pgadmin:
    image: dpage/pgadmin4:latest          # official image
    profiles: ["tools"]                    # NOT started by a plain `docker compose up`
    restart: unless-stopped
    environment:
      PGADMIN_DEFAULT_EMAIL: dev@example.com   # login of the pgAdmin page (dev only)
      PGADMIN_DEFAULT_PASSWORD: dev
      PGADMIN_CONFIG_SERVER_MODE: "False"      # "desktop mode": single user, no login screen
      PGADMIN_CONFIG_MASTER_PASSWORD_REQUIRED: "False"
    ports:
      - "127.0.0.1:5050:80"                # http://localhost:5050, reachable from the Mac only
    volumes:
      - pgadmin-data:/var/lib/pgadmin      # keeps your settings and saved queries
      - ./docker/pgadmin/servers.json:/pgadmin4/servers.json:ro   # pre-registers our DB
    depends_on:
      db:
        condition: service_healthy

volumes:
  db-data:
  pgadmin-data:
```

New things here:

| Line | Meaning |
|---|---|
| `profiles: ["tools"]` | the service only starts when you ask for the profile, so `npm run db:up` stays light |
| `127.0.0.1:5050:80` | pgAdmin listens on port 80 **inside** the container; we publish it on the Mac's port 5050, local only |
| `SERVER_MODE: False` | pgAdmin has two modes: server (multi-user, login) and desktop (just you). Dev = desktop |
| `servers.json` | without it you'd add the connection by hand in the UI the first time |
| `depends_on … service_healthy` | waits for the `db` healthcheck from task 003 before starting |

### 2b. `docker/pgadmin/servers.json` (committed: it contains no password)

```json
{
  "Servers": {
    "1": {
      "Name": "bel-events (local Docker)",
      "Group": "Servers",
      "Host": "db",
      "Port": 5432,
      "MaintenanceDB": "bel_events",
      "Username": "bel_events",
      "SSLMode": "prefer"
    }
  }
}
```

`Host` is **`db`**, not `localhost`: inside Docker, `localhost` is the pgAdmin container itself. Containers in the
same compose file find each other by **service name**.

### 2c. `package.json` scripts

```json
"db:admin":      "docker compose --profile tools up -d pgadmin && open http://localhost:5050",
"db:admin:stop": "docker compose stop pgadmin"
```

### 2d. Use it

```bash
npm run db:admin
```

1. The page opens at <http://localhost:5050> (the first start takes ~20 s).
2. Left panel: **Servers → bel-events (local Docker)** → password `bel_events` (tick "Save password").
3. **Databases → events → Schemas → public → Tables**: right-click a table → **View/Edit Data → First 100 Rows**.
4. **Tools → Query Tool** (or the toolbar icon): the SQL editor. `F5` runs the query, `F7` shows the query plan
   (`EXPLAIN`), useful later for task 006 and the indexes from task 004.

> pgAdmin reads `servers.json` **only the first time** (empty `pgadmin-data` volume). If you change it later:
> `docker compose rm -sf pgadmin && docker volume rm <project>_pgadmin-data`, then `npm run db:admin` again.

---

## Step 3. A desktop GUI for the prod database (through the SSH tunnel)

For prod we don't run pgAdmin on the VPS (see "the one rule"). A desktop app on the Mac connects **over SSH**,
with the **read-only user** `bel_events_dev_ro` created in task 003 A4, so a wrong click can't change real data.

### 3a. Pick one app

| App | Price | Notes |
|---|---|---|
| **DBeaver Community** | free, open source | full-featured, every database, a bit busy-looking. `brew install --cask dbeaver-community` |
| **TablePlus** | free version with limits (tabs / connections), paid licence | fast, very Mac-like. `brew install --cask tableplus` |
| **JetBrains Database tool** | included in paid JetBrains IDEs / DataGrip | if you already use a JetBrains IDE, nothing to install |
| **Postico 2** | Mac only, free trial, paid licence | PostgreSQL only, very simple |

Recommendation: **DBeaver Community** if you want free, **TablePlus** if you want the nicest Mac app. They all work
the same way below. (Check the current pricing on their websites: it changes.)

### 3b. Two connections in the app

| Setting | `bel-events (local)` | `bel-events (PROD, read-only)` |
|---|---|---|
| Host | `localhost` | the container IP on the VPS (see below) |
| Port | `5434` (Docker, see task 003 B1) | `5432` (inside the VPS) |
| Database | `bel_events` | `bel_events` |
| User | `bel_events` | `bel_events_dev_ro` |
| Password | `bel_events` | from your password manager |
| SSH tab | off | **on**: host = your VPS, user = your SSH user, auth = your SSH key |
| Colour / label | default | **red**, and tick "read-only connection" if the app offers it |

Find the container IP (it can change when the database restarts):

```bash
ssh vps "docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}' <resource-uuid>"
```

How the SSH tab works: the app opens an SSH connection to the VPS, and from there connects to `<container-ip>:5432`,
an address that only exists inside the VPS. It's the same as the manual tunnel of task 003 A4
(`ssh -N -L 5433:<container-ip>:5432 vps`), done by the app for you.

> Alternative without the SSH tab: start the manual tunnel from task 003 A4, then connect the app to
> `localhost:5433`. Port **5433** so it doesn't clash with Homebrew PostgreSQL (5432) or the local Docker DB (5434).

**Why a red colour:** sooner or later you'll have both connections open. TablePlus, DBeaver and JetBrains can colour
a connection; red = prod is a common habit.

---

## Step 4. Useful queries to try (in pgAdmin's Query Tool or the desktop app)

Based on the tables of task 004.

```sql
-- How many events per venue, and when was each file last scraped?
SELECT v.code, v.name, f.language, f.event_count, f.scraped_at, f.imported_at
FROM venues v
JOIN scrape_files f ON f.venue_code = v.code
ORDER BY v.code, f.language;

-- Stale or broken scrapers: no new file for 2 days, or 0 events
SELECT venue_code, language, scraped_at, event_count
FROM scrape_files
WHERE scraped_at < now() - interval '2 days' OR event_count = 0;

-- Concerts this weekend in Brussels, title in French (fallback to English)
SELECT e.id, coalesce(fr.title, en.title) AS title, s.date, s.time, s.status
FROM events e
JOIN sessions s ON s.event_id = e.id
LEFT JOIN event_translations fr ON fr.event_id = e.id AND fr.language = 'fr'
LEFT JOIN event_translations en ON en.event_id = e.id AND en.language = 'en'
WHERE e.category = 'concert'
  AND e.city = 'Brussels'
  AND s.date BETWEEN '2026-11-28' AND '2026-11-29'
ORDER BY s.date, s.time;

-- Sold-out sessions per venue
SELECT e.venue_code, count(*) AS sold_out
FROM sessions s JOIN events e ON e.id = s.event_id
WHERE s.status = 'sold_out' AND s.date >= current_date
GROUP BY e.venue_code ORDER BY sold_out DESC;

-- Look inside JSONB: every participant name of one event
SELECT p ->> 'name' AS participant, p ->> 'role' AS role
FROM sessions s, jsonb_array_elements(s.participants) AS p
WHERE s.event_id = 'ab:some-slug';
```

New SQL here:

| Syntax | Meaning |
|---|---|
| `LEFT JOIN … AND fr.language = 'fr'` | keep the event even when it has no French row (then `fr.title` is `NULL`) |
| `coalesce(a, b)` | first non-`NULL` value: the language fallback of `GET /api/events` in one function |
| `interval '2 days'` | date arithmetic: `now() - interval '2 days'` = two days ago |
| `p ->> 'name'` | read a JSONB key as text (`->` would return JSONB) |
| `jsonb_array_elements(…)` | turns a JSONB array into rows, one per element |

---

## What we don't do, and why

| Option | Why not |
|---|---|
| pgAdmin / Adminer as a public Coolify service | an admin page on the internet with full DB access: a top target for bots. If one day you really need a web GUI on the VPS, keep it **without a domain**, reach it through an SSH tunnel, and stop it when you're done |
| "Make it publicly available" on the Coolify database | opens port 5432 to the internet; the SSH tunnel gives the same access without that risk |
| Logging into prod as `bel_events` (the owner) from a GUI | one wrong click in an editable grid changes real data. Use `bel_events_dev_ro`; writes go through migrations (task 009) |
| phpMyAdmin | MySQL / MariaDB only, it can't talk to PostgreSQL |

---

## Done when

- [ ] `npm run db:studio` shows the local tables
- [ ] Drizzle Studio on prod (step 1b) shows the prod tables through the tunnel, and editing a row fails with `permission denied`
- [ ] `npm run db:admin` opens pgAdmin at <http://localhost:5050> with "bel-events (local Docker)" already listed, and
      `SELECT count(*) FROM events;` runs in the Query Tool
- [ ] a plain `npm run db:up` does **not** start pgAdmin (profile `tools`)
- [ ] a desktop GUI is installed with two connections: local, and **PROD read-only (red)** over SSH
- [ ] on the prod connection, `UPDATE venues SET name = name;` fails with `permission denied` (proof it's read-only)
- [ ] nothing new is reachable from the internet: no new Coolify domain, port 5432 not public
