# Project documentation

The main tech stack of **bel-events** and how each part is used in this project, **as it is now**.
Exact versions: `package.json`. What each part must do: `specs/`. Why it was built that way: `tasks/`.

## Overview

One Next.js app serves the website, the REST API and the MCP server. All three read the same PostgreSQL database
through the same functions in `src/lib`; they never call each other over HTTP.

```
n8n scrapers ──write──▶ /data/shared/scraped-events-<lang>-<venue>.json
     │                              │
     └─ POST /api/events/fetch ─────┤ (end of the scrape run)
                                    ▼
                      import (src/lib/import) ──▶ PostgreSQL
                                                      │
                                            src/lib/events, src/lib/venues
                                  ┌───────────────────┼───────────────────┐
                                  ▼                   ▼                   ▼
                         website /<lang>/events   GET /api/events    MCP /api/mcp
```

The import is the only code that reads the JSON files. Everything else reads PostgreSQL.

## Tech stack

| Part | Technology | Used for |
|---|---|---|
| Framework | Next.js 16 (App Router), React 19 | website, API and MCP server in one app |
| Language | TypeScript 5 (strict) on Node.js 22 | all the app code |
| Styling | Tailwind CSS 4 | classes in the components |
| Languages EN / FR / NL | next-intl 4 | URLs, strings and dates per language |
| Database | PostgreSQL 18 | events, users, marks |
| Database access | Drizzle ORM + `pg` | queries, schema, migrations |
| Login | Better Auth | magic link by e-mail, sessions |
| Mail | Nodemailer | sends the login mail over SMTP |
| MCP server | mcp-handler 2, MCP Apps (`ext-apps` 2) | lets AI clients search the events |
| Validation | Zod 4 | MCP tool arguments, Server Action arguments |
| Tests | Vitest 5 | unit tests and tests against a real database |
| Lint | ESLint 9 (`eslint-config-next`) | code checks |
| Hosting | Coolify, Docker, GitHub | build and run in production |
| Scraping | n8n (separate project) | writes the JSON files, then starts the import |

## How each part is used

### Next.js and React
- `src/app/[locale]/` = website pages, `src/app/api/` = API routes (Route Handlers)
- components are Server Components by default; only the interactive ones (filters, buttons, overlay…) start with
  `"use client"`
- **Server Actions** (`src/app/[locale]/events/actions.ts`, `login/verify/actions.ts`): the browser calls a server
  function directly, for the seen / interested / like buttons and the login. Each marks action checks the session itself
- the event overlay is an intercepted route (`events/@modal/(.)[id]`): a click in the list opens the overlay, the same
  URL opened directly shows the full page
- **cache** (`cacheComponents`): the functions that read the shared data use `"use cache"`
  (`src/lib/events/cache.ts`). The import clears that cache. Sessions and marks are never cached
- `src/proxy.ts` runs before each page and redirects a URL without a language (`/events` → `/fr/events`)
- event images are plain `<img>`: `next/image` would need every venue's image domain in the config

### Tailwind CSS
- loaded by Turbopack (`next.config.ts`); global CSS and theme variables in `src/app/globals.css`

### next-intl
- the language is always in the URL (`/en/…`, `/fr/…`, `/nl/…`), English by default (`src/i18n/routing.ts`)
- strings in `translations/en.json`, `fr.json`, `nl.json`; dates in Belgian time (`src/i18n/request.ts`)
- links use `Link` / `useRouter` from `src/i18n/navigation.ts`, which add the language

### PostgreSQL and Drizzle
- `src/db/schema.ts` describes the tables, `src/db/index.ts` holds the connection pool (`getDb()`)
- change the structure: edit `schema.ts` → `npm run db:generate` (writes SQL in `drizzle/`) → `npm run db:migrate`
- in production the migrations run before the server starts (`scripts/migrate.mjs`)
- the import writes everything in one transaction, with a lock so two imports can't run together
- details: [`database/`](database/README.md)

### Better Auth and Nodemailer
- `src/lib/login/auth.ts`: magic link valid 15 minutes, session of 30 days; the first login creates the user
- the link opens our own page with a "Log in" button, so a mail scanner can't use the link up
- `src/lib/mail.ts` sends over SMTP: Mailpit in dev, Resend in production (only the `SMTP_*` variables change)
- marks (seen, interested, liked / disliked artists) live in `src/lib/marks/`

### REST API
- `GET /api/events` is public; `POST /api/events/fetch` needs `Authorization: Bearer <EVENTS_FETCH_TOKEN>`
- `GET /api/health` checks the app and the database
- details: [`api-endpoints.md`](api-endpoints.md)

### MCP server
- `src/app/api/mcp/route.ts`: three read-only tools (`search_events`, `get_event`, `list_venues`), no login,
  60 requests per minute per IP (in memory, `src/lib/rate-limit.ts`)
- the event cards shown in the chat are one HTML page built by esbuild (`npm run mcp:ui`, also before each build)
- details: [`mcp-documentation.md`](mcp-documentation.md)

### Tests
- `npm test` runs `src/**/*.test.ts`. The database tests use their own database, `bel_events_test`, created and
  migrated automatically; the local PostgreSQL container must be running

### Hosting
- code on GitHub (`louisdedecker/bel-events`, branch `main`); Coolify builds the `Dockerfile` (Next.js `standalone`
  output) and runs it at https://bel-events.supertoaster.be
- Coolify's proxy handles the domain and HTTPS; the database is its own Coolify resource (`bel-events-db`)
- steps: [task 008](tasks/008%20-%20✅%20-%20deploy%20on%20Coolify%20-%20bel-events.supertoaster.be.md)

## Dev and production

| | Dev (Mac) | Production (Coolify) |
|---|---|---|
| App | `npm run dev`, http://localhost:3000 | Docker container, https://bel-events.supertoaster.be |
| Database | Docker, `localhost:5434` | `bel-events-db`, internal network only |
| Mail | Mailpit, http://localhost:8025 | Resend (SMTP) |
| Scraped files | `data/shared` (copied with `vps-download-shared-json.sh`) | `/data/shared`, written by n8n |
| Variables | `.env.local` | set in the Coolify UI |

`.env.example` lists every variable; the app reads them through `src/lib/env.ts`.

## Commands

| Command | What it does |
|---|---|
| `npm run db:up` | starts the local PostgreSQL |
| `docker compose up -d mailpit` | starts the local mail server |
| `npm run dev` | starts the app |
| `npm test` | runs the tests |
| `npm run lint` · `npm run typecheck` | checks the code |
| `npm run build` | builds for production |
| `npm run db:generate` · `npm run db:migrate` | creates · applies a migration |
| `npm run db:studio` | opens Drizzle Studio to browse the data |

## Folders

| Folder | Content |
|---|---|
| `src/app/` | pages and API routes |
| `src/components/` | React components (`EventCard` and `EventDetails` are shared by every page) |
| `src/lib/` | the logic: events, import, login, marks, MCP, venues |
| `src/db/`, `drizzle/` | schema and connection, migrations |
| `src/i18n/`, `translations/` | language setup, strings |
| `test/` | test setup and fixtures |
| `scripts/` | production migrations, MCP cards build |
| `documentation/` | specs, tasks, reference documents |
