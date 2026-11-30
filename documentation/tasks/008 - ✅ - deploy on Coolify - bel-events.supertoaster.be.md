# 008 - deploy on Coolify: https://bel-events.supertoaster.be

How to deploy the app on the VPS (Coolify v4.7.9). Coolify builds the `Dockerfile` from GitHub, runs the container,
puts it behind its proxy with HTTPS, and restarts it. Automatic deploys on push come in task 009.

```
browser ──https──▶ DNS A record → 51.83.77.100 (VPS)
                        ▼
                  Coolify proxy (HTTPS, Let's Encrypt)
                        ▼ port 3000
                  bel-events-app (migrations, then node server.js) ──▶ bel-events-db:5432
                        ▲ reads /data/shared (= /opt/data/shared on the VPS, written by n8n)
```

---

## Deploy a new version (every time)

1. Check it builds on the Mac: `npm run build`
2. Commit and push: `git push origin main` (Coolify deploys **what is on GitHub**, not what is on the Mac)
3. Coolify → project `bel-events` → `production` → `bel-events-app` → **Deploy** (top right)
4. Watch **Logs**: `npm ci` → `next build` → container starts → `[migrate] database up to date`
5. Check: `curl -s https://bel-events.supertoaster.be/api/health` → `{"ok":true,"env":"production",…,"db":{"ok":true,…}}`

New database migrations are applied automatically when the container starts. If a migration fails, the server
doesn't start, the health check fails and Coolify keeps the old container running.

**Env variables are not in git.** The production values live **only** in Coolify → `bel-events-app` →
**Environment Variables** (`APP_ENV`, `DATABASE_URL`, `EVENTS_FETCH_TOKEN`, `EVENTS_DATA_DIR`, see step 5). Your
`.env.local` never reaches Coolify. When the code needs a **new** variable, add it in Coolify (and to
`.env.example`) **before** deploying that code, otherwise the new container can crash on start.

---

## First-time setup (once)

**Dev vs prod: which file does what.** `docker-compose.yml` is **dev only**: `npm run db:up` starts the Mac's
PostgreSQL (port 5434). Coolify never reads it (build pack = **Dockerfile**, which builds only the app). In prod the
database is its own Coolify resource (`bel-events-db`, step 2), and the app finds it through `DATABASE_URL`, set in
the Coolify UI (step 5). Same code everywhere (`getDb()` reads `DATABASE_URL`), only the value changes:

| | `DATABASE_URL` comes from | points to |
|---|---|---|
| dev (Mac) | `.env.local` (never committed) | `localhost:5434` → the compose container |
| prod (Coolify) | Coolify → app → Environment Variables | `<bel-events-db container>:5432` |

`.env*` files never reach Coolify: they're in `.gitignore` (not on GitHub) and `.dockerignore` (not in the image).

### 1. DNS at OVH

OVH → **Web Cloud → Domain names → supertoaster.be → DNS zone → Add an entry**:
type **A**, subdomain `bel-events`, target `51.83.77.100`, TTL default.

Check (a few minutes up to an hour): `dig +short bel-events.supertoaster.be` → `51.83.77.100`.
Do this **before** the first deploy, otherwise Let's Encrypt can't issue the certificate.

### 2. Database

Coolify → project `bel-events` → `production` → **+ New → PostgreSQL** → name `bel-events-db`, **not public**
(details: task 003 part A). Its page, tab **General**, shows the **Postgres URL (internal)**: you need it in step 5.

### 3. GitHub access

Coolify → **Sources → + Add → GitHub App** → follow the steps, give it access to **only** the `bel-events` repo.

### 4. The application

**Before you start: push.** Coolify reads the repo **on GitHub**: if the `Dockerfile` isn't pushed yet, Coolify
can't see it. Check: `git status -sb` must not say `ahead`.

Project `bel-events` → `production` → **+ New → Git Repository (with GitHub App)** (the private repository option).

**Screen "Choose repository"**

| Field | Value |
|---|---|
| Repository | `louisdedecker/bel-events` → **Load Repository** |

(Repo missing from the list? **+ Add GitHub App**, or on GitHub → Settings → Applications → the Coolify app →
Configure → give it access to `bel-events`.)

**Screen "Build configuration"**

| Field | Value | Why |
|---|---|---|
| Branch | `main` | Coolify deploys this branch |
| Build pack | **Dockerfile** (change it!) | the *Smart scan* picks **Docker Compose** because it finds `docker-compose.yml`: wrong, that file is the dev database only |
| Base directory | `/` | the `Dockerfile` is at the root of the repo |
| Dockerfile location | `/Dockerfile` | appears once Build pack = Dockerfile |
| `.env.example` → Review | optional | Coolify offers the 4 variable **names** from `.env.example`; the values come in step 5 |

Not Railpack / Nixpacks: they guess how to build a Next.js app and wouldn't run the migrations before the server.
Not Static: the app needs a Node.js server (API, database).

Then **Continue**.

> ⚠️ **Don't click Deploy yet.** Do steps 5–7 first (env variables, storage, health check). Without
> `DATABASE_URL` the container crashes on start in a loop (`[migrate] Missing environment variable DATABASE_URL`)
> and the site shows `no available server`. The `.env.local` from the Mac is **not** used: Coolify only knows the
> variables set in its UI.

> ⚠️ 2026-11-30: the first try created the resource with **Build Pack: Docker Compose**. Coolify then read the repo's
> `docker-compose.yml`, which is the **dev database only** (service `db`), and showed *"No non-database services
> found in the Docker Compose file. Domains can only be assigned to application services."* The build pack can't be
> changed afterwards: **delete that resource and create it again** with **Dockerfile**. (Coolify never uses
> `docker-compose.yml`; it stays a dev-only file.)

Then, in the new application, tab **General**:

| Field | Value |
|---|---|
| Name | `bel-events-app` |
| Domains | `https://bel-events.supertoaster.be` (the `https://` makes Coolify get the certificate) |
| Direction | default |
| Base Directory / Dockerfile Location | `/` / `/Dockerfile` |
| Ports Exposes | `3000` |
| Port Mappings | **empty** (a mapping opens the port on the VPS past the proxy and breaks zero-downtime deploys) |

### 5. Environment variables

**Required**: the app doesn't start without them. Tab **Environment Variables** (none of them "build time"):

| Name | Value |
|---|---|
| `APP_ENV` | `production` |
| `DATABASE_URL` | Coolify → project `bel-events` → `production` → the **PostgreSQL resource `bel-events-db`** → **General** tab → copy **Postgres URL (internal)** (see below) |
| `EVENTS_FETCH_TOKEN` | a new value: `openssl rand -hex 32` (don't reuse the dev one) |
| `EVENTS_DATA_DIR` | `/data/shared` |

**`DATABASE_URL`: internal, not public.** The database page shows two URLs:

| Field on the `bel-events-db` page | Looks like | Use it? |
|---|---|---|
| **Postgres URL (internal)** | `postgres://bel_events:<password>@euca4e9yyzpqgjslcmncfej5:5432/bel_events` | ✅ yes: the host is the database **container name**, reachable only from containers on Coolify's Docker network (like our app) |
| Postgres URL (public) | `postgres://…@51.83.77.100:<port>/…` | ❌ no: only exists if the database is made public, which it must not be |

Paste it as is (it contains the password: never in git or chat).

Save `EVENTS_FETCH_TOKEN` in the password manager: n8n needs the same value (`Authorization: Bearer <token>` on
`POST /api/events/fetch`). Lost it? Generate a new one and update Coolify **and** n8n, otherwise imports get `401`.

### 6. Storage (the scraped files)

Tab **Persistent Storage → + Add → Directory Mount**: source `/opt/data/shared` → destination `/data/shared`.
The container runs as user `node` (uid 1000), so the files must be readable: `ls -ln /opt/data/shared` on the VPS
(`-rw-r--r--` is fine).

### 7. Health check

Tab **Healthcheck**: enabled, path `/api/health`, port `3000`.

Why: on each deploy Coolify switches traffic to the new container only once `/api/health` answers 200 (app up **and** database reachable); if it never does, the deploy fails and the old container keeps serving the site.

### 8. First deploy

Before clicking: the 4 env variables of step 5 are set ✅, the mount of step 6 ✅, the health check of step 7 ✅.
(Added or changed one after a deploy? **Redeploy**: a variable only reaches a **new** container.)

1. **Deploy**, then check:
   ```bash
   curl -s https://bel-events.supertoaster.be/api/health                  # ok + db ok
   curl -sI http://bel-events.supertoaster.be | head -3                    # 301/308 → https
   curl -s --max-time 5 http://51.83.77.100:3000 || echo "3000 closed ✅"
   ```
2. The prod database starts empty: run the first import once
   ```bash
   curl -s -X POST https://bel-events.supertoaster.be/api/events/fetch \
     -H "Authorization: Bearer <EVENTS_FETCH_TOKEN>"
   ```
3. Open https://bel-events.supertoaster.be: events in EN / FR / NL.

Daily imports (n8n HTTP Request node calling the URL above with the token) are set up in the scraper project.

---

## Troubleshooting

### `no available server` (HTTPS 503)

That's the Coolify proxy (Traefik) saying: "I know this domain, but no healthy container answers it". The app
container is crashing, starting, or failing its health check. Look at its logs: Coolify → app → **Logs**, or on the
VPS:

```bash
ssh ubuntu@<vps-host>
sudo docker ps -a | grep -v Up                     # the app container: "Restarting (1)" = it crashes on start
sudo docker logs --tail 30 <container name>
sudo docker inspect <container name> --format '{{range .Config.Env}}{{println .}}{{end}}' | cut -d= -f1
                                                   # names only: which env variables does the container have?
```

Seen on 2026-11-30, the first deploy: `[migrate] Missing environment variable DATABASE_URL` in a loop. Steps 5–6
weren't done yet (no `APP_ENV` / `DATABASE_URL` / `EVENTS_FETCH_TOKEN` / `EVENTS_DATA_DIR`, no mount). Fix: add
them, then **Redeploy** (a new env variable only reaches a **new** container).

---

## What in the code makes this work

| File | Why |
|---|---|
| `Dockerfile` | 2 stages: build with all dependencies, run with only `.next/standalone` + `drizzle/` + `scripts/` (+ `node_modules/drizzle-orm` and `pg` for the migrator, which standalone doesn't include) |
| `.dockerignore` | keeps `node_modules`, `.next`, `.git`, `.idea`, `.env*`, `data`, `coverage` out of the image |
| `next.config.ts` | `output: "standalone"`: `server.js` + only the needed `node_modules` → small image |
| `scripts/migrate.mjs` | applies new `drizzle/*.sql` migrations, run before `node server.js` |
| `src/db/index.ts` | `getDb()` creates the pool on first use, so `next build` works without `DATABASE_URL` (callers: `getDb().select(…)` instead of `db.select(…)`) |

Test the image on the Mac (local database running):
```bash
docker build -t bel-events-app .
docker run --rm -p 3001:3000 \
  -e DATABASE_URL=postgres://bel_events:bel_events@host.docker.internal:5434/bel_events \
  -e EVENTS_FETCH_TOKEN=test -e APP_ENV=docker-test \
  bel-events-app
curl -s http://localhost:3001/api/health      # {"ok":true,"env":"docker-test",…}
```

Right after `docker run`, Docker accepts the connection before Next.js listens: curl gets `Connection reset by peer`.
Wait a second, or `curl -s --retry 15 --retry-all-errors --retry-delay 1 http://localhost:3001/api/health`.

Tested 2026-11-30 ✅: build passes without any `.env` file (image 352 MB); logs `[migrate] database up to date` then
Next.js ready; `/api/health` ok + db ok; `POST /api/events/fetch` imported 888 events; `/` → `/en/events` 200,
`/fr/events` and `/nl/events` 200; `npm run typecheck`, `lint`, `test` (105 tests) pass.

---

## Done when

Live 2026-11-30 ✅: `/api/health` → `ok` + db `ok` (`env: production`); `http://` redirects to `https://`;
`http://51.83.77.100:3000` doesn't answer; `/api/events` returns events; `/en/events`, `/fr/events`, `/nl/events` 200.


- [x] code: build works without `DATABASE_URL`, `Dockerfile` + `.dockerignore` + `scripts/migrate.mjs`, image tested on the Mac ✅ (2026-11-30)
- [x] `main` pushed to GitHub ✅ (2026-11-30)
- [x] DNS: `dig bel-events.supertoaster.be` → `51.83.77.100` ✅ (2026-11-30)
- [x] Coolify: `bel-events-db` running, not public; `bel-events-app` configured (steps 4–7) ✅ (2026-11-30)
- [x] `/api/health` OK over HTTPS, port 3000 closed from outside, first import done, site shows events ✅ (2026-11-30)
- [x] docs updated: `documentation/database/migrations.md` (prod row), `README.md` (prod URL), `website-specs.md` (status) ✅ (2026-11-30)

## Not in this task

- automatic deploy on push: **task 009**
- backups: `LATER - postgresql backups on coolify.md`
- rate limiting: `LATER - abuse protection.md`
- final name / domain: `LATER - project name.md` (new domain = new DNS record + the Domains field)
