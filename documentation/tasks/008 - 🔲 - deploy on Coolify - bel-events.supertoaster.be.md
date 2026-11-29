# 008 - deploy on Coolify: https://bel-events.supertoaster.be

> Rewritten 2026-11-29: the first version assumed docker compose + nginx by hand. The VPS runs **Coolify v4.7.9**,
> so Coolify builds, runs, proxies (HTTPS) and restarts the app. This task does the **first deploy by hand**;
> automatic deploys after each push come in task 009.

## High-level overview

```
browser ──https://bel-events.supertoaster.be──▶ OVH DNS: A record → 51.83.77.100 (the VPS)
                                                    │
                                                    ▼
                         Coolify proxy (Traefik, ports 80/443, Let's Encrypt certificate)
                                                    │  container port 3000, inside the Docker network
                                                    ▼
          bel-events-app (our Dockerfile: migrations, then `node server.js`) ──▶ bel-events-db:5432 (PostgreSQL)
                         ▲ reads /data/shared (= /opt/data/shared on the VPS, written by n8n)
```

What we do, in order:

| Part | Where | What |
|---|---|---|
| A | code (Mac) | make the app buildable without secrets, add a `Dockerfile` that runs the migrations on start |
| B | GitHub | push `main` (Coolify builds from GitHub) |
| C | OVH | DNS record `bel-events.supertoaster.be` → VPS |
| D | Coolify | database (if not done in task 003), then the app: source, build, domain, env variables, storage, health check |
| E | browser / terminal | deploy, check, first import of the events |

## Your notes from the other project: do they help?

| Note | Here | Why |
|---|---|---|
| OVH → DNS → add **A** record → `51.83.77.100` | ✅ **yes**, exactly this (part C) | the subdomain must point to the VPS before Coolify can get the HTTPS certificate |
| "don't touch anything about ports" | ✅ **mostly yes**: leave **Port Mappings empty**. Only set **Ports Exposes** to `3000` | see below |
| `Port Mappings 3001:3001` / `3002:3001` | ❌ **not for this app** | that was to reach an app at `http://51.83.77.100:3002` **without a domain** |
| Domains `https://x.com,https://www.x.com` + Direction "Redirect to www" | ❌ **not for a subdomain** | nobody types `www.bel-events.supertoaster.be`. One domain, Direction stays at its default |

**Ports, the short version.** Two different things:

- **Ports Exposes** = the port the app listens on **inside** its container. `next start` / `server.js` listen on
  **3000**, so `3000`. The proxy sends the domain's traffic there. Required.
- **Port Mappings** `host:container` = also open that port **on the VPS itself**, to the whole internet, past the
  proxy (no HTTPS, no domain). With a domain you **don't want this**. It also blocks Coolify's *rolling update*
  (zero-downtime deploy: the new container starts before the old one stops; two containers can't hold the same host
  port). The `3002:3001` fix in your notes was needed only because another app already held host port 3001.

---

## Part A: code changes (Mac)

### A1. Don't need `DATABASE_URL` to build

Tested on 2026-11-29: a fresh clone without `.env.local` (exactly what Coolify has) **fails** `npm run build`:

```
Error: Failed to collect configuration for /api/events/fetch
  [cause]: Error: Missing environment variable DATABASE_URL   (src/db/index.ts:15)
```

`next build` loads every route file to inspect it, and `src/db/index.ts` creates the pool **when the file loads**,
which reads `env.databaseUrl`, which throws. With a fake URL the build passes (so it never really connects). Fix:
create the pool on first use.

```ts
// src/db/index.ts
let instance: NodePgDatabase<typeof schema> | undefined;

/** The database, created on the first call (not at import, so `next build` doesn't need DATABASE_URL). */
export function getDb() {
  if (!instance) {
    const pool = globalForDb.pool ?? createPool();
    if (process.env.NODE_ENV !== "production") globalForDb.pool = pool;
    instance = drizzle(pool, { schema });
  }
  return instance;
}
```

and in the 5 files that import it (`health/route.ts`, `get-venues.ts`, `query.ts`, `last-import.ts`,
`import-events.ts`): `db.select(…)` → `getDb().select(…)`.

Why not give Coolify `DATABASE_URL` at build time? It would work, but a secret passed to `docker build` can end up in
the image's metadata, and the build would depend on prod settings for no reason.

### A2. `output: "standalone"`

```ts
// next.config.ts
const nextConfig: NextConfig = {
  output: "standalone", // .next/standalone = server.js + only the node_modules it uses → small image
  // …
};
```

### A3. Migrations on start: `scripts/migrate.mjs`

Same code as `test/global-setup.ts` step 2 (`drizzle-orm`'s `migrate()`, not `drizzle-kit`, which is a dev tool and
isn't in the image):

```js
// scripts/migrate.mjs: applies the drizzle/*.sql migrations this database doesn't have yet, then exits.
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
await client.end();
console.log("[migrate] database up to date");
```

The container runs `node scripts/migrate.mjs && node server.js`. If a migration fails, the server never starts, the
health check fails, and Coolify **keeps the old container** (rolling update). Running it when nothing is new is
harmless (see `documentation/database/migrations.md`).

### A4. `Dockerfile` + `.dockerignore`

```dockerfile
# 1. build: everything needed to compile
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# 2. run: only what the server needs (no TypeScript, no dev tools)
FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/drizzle ./drizzle
COPY --from=build /app/scripts ./scripts
# standalone only copies the drizzle-orm files the app uses; the migrator isn't one of them
COPY --from=build /app/node_modules/drizzle-orm ./node_modules/drizzle-orm
USER node
EXPOSE 3000
CMD ["sh", "-c", "node scripts/migrate.mjs && node server.js"]
```

`HOSTNAME=0.0.0.0`: listen on every network interface of the container, otherwise the proxy can't reach it.

```
# .dockerignore: never send these into the image
node_modules
.next
.git
.env*
data
```

### A5. Test the image on the Mac

```bash
docker build -t bel-events-app .
docker run --rm -p 3001:3000 \
  -e DATABASE_URL=postgres://bel_events:bel_events@host.docker.internal:5434/bel_events \
  -e EVENTS_FETCH_TOKEN=test -e APP_ENV=docker-test \
  bel-events-app
curl -s http://localhost:3001/api/health      # {"ok":true,"env":"docker-test",…}
```

(`host.docker.internal` = "the Mac", seen from inside a container.)

## Part B: push to GitHub

```bash
git push -u origin main
```

Coolify reads the code from GitHub, so every deploy deploys **what is pushed**, not what is on the Mac.

## Part C: DNS at OVH

OVH → **Web Cloud → Domain names → supertoaster.be → DNS zone → Add an entry**:

| Field | Value |
|---|---|
| Type | **A** |
| Subdomain | `bel-events` |
| Target | `51.83.77.100` |
| TTL | default |

Check from the Mac (can take a few minutes up to an hour):

```bash
dig +short bel-events.supertoaster.be     # → 51.83.77.100   (on 2026-11-29: empty, not created yet)
```

Do this **before** the first deploy: Let's Encrypt checks the domain points to the VPS before giving a certificate.

## Part D: Coolify

### D1. Database

If not done yet: task 003 part A (project `bel-events` → environment `production` → PostgreSQL `bel-events-db`,
**not** public). Copy its **Postgres URL (internal)**.

### D2. Let Coolify read the (private) GitHub repo

**Sources → + Add → GitHub App** (once per GitHub account). Coolify walks you through creating the app on GitHub;
give it access to **only** `bel-events`. The app also lets Coolify get push notifications (webhooks), used in task 009.

### D3. Create the application

Project `bel-events` → `production` → **+ New → Private Repository (with GitHub App)** → repo `bel-events`, branch
`main`, **Build Pack: Dockerfile**.

Tab **General**:

| Field | Value |
|---|---|
| Name | `bel-events-app` |
| Domains | `https://bel-events.supertoaster.be` (with `https://`: that's what makes Coolify request the certificate) |
| Direction | leave the default |
| Base Directory / Dockerfile Location | `/` / `/Dockerfile` |
| Ports Exposes | `3000` |
| Port Mappings | **empty** |

### D4. Environment variables

Tab **Environment Variables** (production values, never in git):

| Name | Value | Build time? |
|---|---|---|
| `APP_ENV` | `production` | no |
| `DATABASE_URL` | the internal URL from D1 (`postgres://bel_events:…@<container>:5432/bel_events`) | **no** (thanks to A1) |
| `EVENTS_FETCH_TOKEN` | new: `openssl rand -hex 32` (keep a copy in your password manager, n8n needs it) | no |
| `EVENTS_DATA_DIR` | `/data/shared` | no |

#### How to create `EVENTS_FETCH_TOKEN`

**New** means you generate a fresh value for production and don't reuse the one in your `.env.local`. Dev and prod
never share a secret, so a leaked `.env.local` doesn't put production at risk.

On your Mac:
```bash
openssl rand -hex 32
# → 9f3c1a7e5b…  (64 characters)
```
- `rand 32`: 32 random bytes (256 bits) from a cryptographically secure source, which is impossible to guess
  (task 005 requires at least 32 bytes)
- `-hex`: written as hexadecimal (0–9, a–f), 2 characters per byte, so **64 characters**. There are no spaces, quotes
  or `/`, so you can paste it safely into an env variable or an HTTP header

**Keep a copy in your password manager**, because the same value has to go in two places:

| Where | Why |
|---|---|
| Coolify → `bel-events-app` → env variable `EVENTS_FETCH_TOKEN` | the app compares incoming requests with it |
| n8n → the workflow that calls `POST /api/events/fetch` | n8n sends it as `Authorization: Bearer <token>` |

```
n8n ──POST /api/events/fetch──▶ bel-events-app
     Authorization: Bearer 9f3c…   compares with process.env.EVENTS_FETCH_TOKEN
                                   match → import · no match → 401
```

If you lose it, generate a new one and update **both** places. Until you do, n8n's imports fail with
`401 Unauthorized`.

### D5. Storage: the scraped files

Tab **Persistent Storage → + Add → Directory Mount**:

| Field | Value |
|---|---|
| Source path (on the VPS) | `/opt/data/shared` (the folder `vps-download-shared-json.sh` downloads from) |
| Destination path (in the container) | `/data/shared` |

The container runs as user `node` (uid 1000): the files must be readable by it. Check on the VPS:
`ls -ln /opt/data/shared` (files `-rw-r--r--` are fine).

### D6. Health check

Tab **Healthcheck**: enabled, path `/api/health`, port `3000`. It answers **503** when the database is unreachable
(task 003), so a container that can't reach PostgreSQL is never put in front.

## Part E: deploy and check

1. **Deploy** (top right). Watch the **Logs**: `npm ci` → `next build` → container starts →
   `[migrate] database up to date`.
2. Checks:

```bash
curl -s https://bel-events.supertoaster.be/api/health     # {"ok":true,"env":"production",…,"db":{"ok":true,…}}
curl -sI http://bel-events.supertoaster.be | head -3       # 301/308 → https
curl -s --max-time 5 http://51.83.77.100:3000 || echo "3000 closed ✅"
```

3. The prod database starts **empty**: trigger the first import once (task 005):

```bash
curl -s -X POST https://bel-events.supertoaster.be/api/events/fetch \
  -H "Authorization: Bearer <EVENTS_FETCH_TOKEN>"
```

4. Open https://bel-events.supertoaster.be: events in EN / FR / NL.

Daily imports from n8n (HTTP Request node at the end of `scraper - events - loop`, calling the URL above with the
token) belong to the **scraper project**, not this one.

---

## Done when

- [ ] A: build works without `DATABASE_URL`, `Dockerfile` + `.dockerignore` + `scripts/migrate.mjs`, image tested on the Mac 🔲
- [ ] B: `main` pushed to GitHub 🔲
- [ ] C: `dig bel-events.supertoaster.be` → `51.83.77.100` 🔲
- [ ] D: `bel-events-db` running, not public; `bel-events-app` configured (domain, port 3000, no mapping, env, storage, health check) 🔲
- [ ] E: `/api/health` OK over HTTPS, port 3000 closed from outside, first import done, site shows events 🔲
- [ ] docs updated: `documentation/database/migrations.md` (prod row), `README.md` (prod URL), `website-specs.md` (status) 🔲

## Not in this task

- automatic deploy on push, with checks first: **task 009**
- backups: `LATER - postgresql backups on coolify.md`
- rate limiting: `LATER - abuse protection.md`
- the final name / domain: `LATER - project name.md` (changing the domain later = DNS record + the Domains field)
