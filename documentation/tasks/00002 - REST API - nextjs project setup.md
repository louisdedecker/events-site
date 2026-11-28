# 00002 - REST API: Next.js project setup

## High-level overview

Create the Next.js + TypeScript application that will hold the REST API (and later the website), with:

- the **App Router** (`src/app/`): the current Next.js way of defining pages and API routes
- **TypeScript** in strict mode
- the event types copied from the scraper project
- environment variables (`.env`) for configuration
- **Vitest** for unit tests of our own logic (file reading, filtering)

Result: `npm run dev` starts a server on `http://localhost:3000` and `GET /api/health` answers `{ "ok": true }`.

---

## Steps in more detail

### 1. Create the app

Run this at the repository root (the folder holding `CLAUDE.md`):

```bash
npx create-next-app@latest . --ts --app --src-dir --eslint --import-alias "@/*" --use-npm
```

| Flag | Meaning |
|---|---|
| `.` | create in the current folder |
| `--ts` | TypeScript |
| `--app` | App Router (`src/app/…`) instead of the old Pages Router |
| `--src-dir` | put the code in `src/` so it stays separate from config files and `documentation/` |
| `--import-alias "@/*"` | write `import x from "@/lib/x"` instead of `../../../lib/x` |

> If `create-next-app` refuses because the folder isn't empty (`CLAUDE.md`, `commit.sh`, `.idea`), create the app
> in a temporary folder and move its files here.

It asks about Tailwind. Say **yes**: the website part will use it.

### 2. Target folder structure

```
src/
├─ app/
│  ├─ api/
│  │  ├─ health/route.ts          GET /api/health        (this task)
│  │  └─ events/
│  │     ├─ route.ts              GET /api/events        (task 00006)
│  │     └─ fetch/route.ts        POST /api/events/fetch (task 00005)
│  └─ page.tsx                    website (later)
├─ lib/
│  ├─ events/                     querying events from PostgreSQL (task 00006)
│  ├─ import/                     reading the JSON files + import into PostgreSQL (task 00005)
│  ├─ languages.ts                language fallback order (tasks 00006, 00005)
│  ├─ rate-limit.ts               (LATER - abuse protection)
│  └─ env.ts                      validated environment variables
├─ db/                            Drizzle schema + connection (tasks 00003–00004)
└─ types/
   └─ events-entities.ts          copied from the scraper project
```

How Next.js turns files into URLs: **the folder path is the URL**, and a file named `route.ts` makes that folder an
API endpoint. So `src/app/api/events/fetch/route.ts` → `/api/events/fetch`.

### 3. Copy the event types

```bash
cp "../20260611 scraper - events - api/documentation/events-documentation/events-entities.ts" src/types/
```

This file is the **contract** between the scrapers and us. Add a comment at the top saying where it comes from, and
copy it again whenever the scraper project changes it (`schemaVersion` changes when the format does).

### 4. Environment variables

`.env.local` (never committed: `create-next-app` already puts `.env*` in `.gitignore`):

```bash
# folder holding scraped-events-<lang>-<venue>.json
EVENTS_DATA_DIR=./data/shared
# token required by POST /api/events/fetch (task 00005). Generate with: openssl rand -hex 32
EVENTS_FETCH_TOKEN=change-me
# PostgreSQL (task 00003)
DATABASE_URL=postgres://bel_events:bel_events@localhost:5434/bel_events
```

Commit an `.env.example` with the same keys and fake values, so anyone knows what to set.

Read them in one place and fail early if one is missing. Sample `src/lib/env.ts`:

```ts
function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

export const env = {
  eventsDataDir: process.env.EVENTS_DATA_DIR ?? "/data/shared",
  // getters: only throw when the value is actually used
  get eventsFetchToken() { return required("EVENTS_FETCH_TOKEN"); },
  get databaseUrl() { return required("DATABASE_URL"); },
};
```

### 5. Local test data

For development, copy a few real files from the VPS into `./data/shared/` (and add `/data` to `.gitignore`):

```bash
scp "vps:/path/to/n8n/shared/scraped-events-*.json" ./data/shared/
```

### 6. A first route: `/api/health`

`src/app/api/health/route.ts`:

```ts
import { connection } from "next/server";

export async function GET() {
  await connection(); // wait for a real request: never prerender this at build time
  return Response.json({ ok: true, time: new Date().toISOString() });
}
```

> **Next 16 change.** `create-next-app` now turns on **Cache Components** (`cacheComponents: true` in
> `next.config.ts`). With it, a GET handler that reads nothing from the request is **prerendered at build time**, so
> `time` would be frozen at the build date. The old fix, `export const dynamic = "force-dynamic"`, was **removed**
> (the build fails if it's there), and so was `export const runtime`. The new way is `await connection()`: "stop
> prerendering here, wait for a request". `npm run build` shows the result: `ƒ /api/health` (dynamic) instead of
> `○` (static).

Check it: `npm run dev`, then `curl http://localhost:3000/api/health`.

That's the whole Route Handler model: **export a function named after the HTTP verb**. It gets a `Request` and
returns a `Response`. These are standard Web API objects, not Next.js-specific ones.

### 7. Unit tests

```bash
npm i -D vitest "@types/node@^22"
```

(`@types/node` goes from the template's `^20` to `^22`: it matches our Node version, and vitest refuses the old one.)

Scripts in `package.json`:

| Script | Command | Why |
|---|---|---|
| `test` | `vitest run` | run once and exit (what CI and the checklist need) |
| `test:watch` | `vitest` | re-run tests on every save while you code |
| `typecheck` | `next typegen && tsc --noEmit` | Next generates global types such as `LayoutProps` into `.next/`; without `typegen`, a plain `tsc` on a fresh clone fails |

`vitest.config.mts` repeats the `@/*` alias from `tsconfig.json` so tests can `import … from "@/lib/env"` (`.mts` because
the project isn't `"type": "module"`). A first test, `src/lib/env.test.ts`, checks `env.ts` with `vi.stubEnv`. We'll write tests for the file-reading logic in task 00005 and the JSON mapping in task 00006. That logic is plain
TypeScript and doesn't need a running server.

---

## Done when

- [x] `npm run dev` works and `GET /api/health` answers `200 { ok: true }`
- [x] `src/types/events-entities.ts` is present
- [x] `.env.example` is committed, `.env.local` is ignored by git
- [x] `npm run lint`, `npm run typecheck` and `npm test` pass (plus `npm run build`)

---

## What was done (2026-11-28)

- `create-next-app` refused the non-empty folder, so the app was created in a temp folder and copied here
  (without its `.git`, and without touching `CLAUDE.md`). Versions: **Next 16.4.6**, React 19.3, Tailwind 4.3,
  TypeScript 5, Vitest 5.
- `create-next-app` also added `AGENTS.md`: Next.js's notes for AI agents ("read the docs bundled in
  `node_modules/next/dist/docs/`, this Next.js is newer than your training"). `next dev` re-adds it, so it's committed.
- `.gitignore`: `.env*` already ignored everything, so `!.env.example` was added to commit the template, plus `/data`.
- `.env.local` was created from `.env.example` (fake values; set a real token in task 00005).
- `data/shared/` exists but is empty: step 5 (copy JSON files from the VPS) is for you to do, it needs your SSH access.
- Because of the Next 16 change above, the route samples in task 00005 and task 00006 were updated: no more
  `export const dynamic` / `export const runtime`.
