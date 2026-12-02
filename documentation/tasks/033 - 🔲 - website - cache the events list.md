# 033 · Cache the events list between requests

Follow-up of the code review (task 032, recommendation 1; rule `server-cache-lru` of the React best practices skill).

# Status
- plan · done ✅
- decisions 1 and 2 · done ✅
- open question 3 (import frequency, information only) 🔲
- A · cached data functions (`getEvents`, `getEvent`, `getVenues`, `getLastImport`) ✅
- B · the import clears the cache ✅
- C · tests, build, local check (import → new data shows) ✅
- D · prod check on Coolify: deployed ✅ · first import after the deploy 🔲
- docs updated (`api-endpoints.md`, `website-specs.md`, `mcp-documentation.md`, this file) ✅

# Why

Every visit to `/events` (and every call to `GET /api/events` and the MCP `search_events` tool) reads **all** current
events, their sessions, the venue list and the last import date from PostgreSQL, then filters them in TypeScript
(task 011, decision 2). But that data only changes when n8n calls `POST /api/events/fetch` (the import).
In between, every visitor gets the same rows, read again and again.

Measured in dev (2026-12-01): ~888 events, the JSON of the list is **~1.7 MB per language**, and the 2 queries take
~40 ms on the Mac. So the gain per visit is modest (tens of ms); the real gains are:
- the database does almost nothing between imports, however many visitors (or scripts: see `abuse protection.md`)
- the time of a visit no longer grows with the number of events

# How the cache works (in plain words)

## What is cached
The **data** that is the same for everyone, at the level of the functions that read it:

| function | cached result | one entry per… |
|---|---|---|
| `getEvents({ language, venue })` | all current events in that language (all upcoming filtering, search, category, paging still runs per visit) | language × venue (3 languages × "all venues" + each venue chosen) |
| `getEvent(id, language)` | one event (detail page, overlay, MCP `get_event`) | event × language |
| `getVenues()` | the venue dropdown | one entry |
| `getLastImport()` | the footer's "Events updated on …" | one entry |

**Not cached** (they're per user or per visit): the session, the user's marks (seen / interested / thumbs), the
filters of the URL, "today" (the `upcoming` and `when` filters run after the cache, so the list still changes at
midnight without a new import).

Because the cache sits on these shared functions, `/events`, the detail page, `GET /api/events` and the MCP tools
all use it.

## How
Next.js 16 with Cache Components (already on: `cacheComponents: true` in `next.config.ts`) has the `"use cache"`
directive. Put at the top of an async function, it means "the result depends only on the arguments: keep it".

```ts
// src/lib/events/get-events.ts
import { cacheLife, cacheTag } from "next/cache";

export async function getEvents(opts: EventQueryOptions): Promise<Event[]> {
  "use cache";
  cacheTag("events");      // a label: "clear everything labelled events" is one call, after an import
  cacheLife("hours");      // without an import: refreshed after 1 hour, never older than 1 day (decision 1)
  const { rows, sessionRows } = await queryEvents(opts);
  // … unchanged
}
```

- **The key** of an entry = the function + its arguments (`{ language: "fr", venue: undefined }`) + the build id.
  Same arguments → same entry. A new deploy has a new build id → it starts with an empty cache.
- **Where**: in the memory of the Node.js server (the Coolify container), an LRU of **50 MB** by default
  (`cacheMaxMemorySize`): when full, the least recently used entries go first. Our worst case is ~5 MB for the
  3 full lists + the venue variants + the details: well under. A container restart empties it: the next visit
  reads PostgreSQL again, nothing breaks.
- **What is stored** is the serialized result (the `Event[]` JSON), not the database connection: the cached
  function's arguments and result must be plain data (they are).

```ts
// src/lib/import/import-events.ts, at the end of a successful import (after the COMMIT)
import { revalidateTag } from "next/cache";

revalidateTag("events", { expire: 0 }); // decision 2: the next visit gets the new data
```

## How long
Two mechanisms, used together:
1. **On import (the main one)**: the import calls `revalidateTag("events", { expire: 0 })` → every entry labelled `events` is
   marked out of date; the next visit reads PostgreSQL again and stores the new result.
2. **By time (a safety net)**: `cacheLife(profile)` says how long an entry may be used without an import. It covers
   data changed *outside* the import (an SQL fix in DBeaver, a migration). Next.js' profiles:

   | profile | `revalidate` (server: refreshed in the background after…) | `expire` (server: never served after…) |
   |---|---|---|
   | `minutes` | 1 minute | 1 hour |
   | `hours` | 1 hour | 1 day |
   | `days` | 1 day | 1 week |
   | `max` | 30 days | 1 year |

   "revalidate" = after that time, the next visitor still gets the stored list at once, and Next.js reads the
   database in the background for the following visitors ("stale-while-revalidate").

There's also a **browser** side: the router keeps a page it already showed for a short time (the profile's `stale`,
5 minutes for these profiles, at least 30 s) when you navigate back to it. Same as today's behaviour for prefetched
pages; a full reload always asks the server.

# Plan

## A · Cached data functions
- `"use cache"` + `cacheTag("events")` + `cacheLife(…)` in `getEvents`, `getEvent`, `getVenues`, `getLastImport`
- `getEvent` stays a separate cached function (one small entry per event), not a lookup in the cached list: the
  overlay must not pull a 1.7 MB list just to show one event
- they must never read `headers()` / `cookies()` (forbidden inside `"use cache"`): they don't today, only the
  session does, and it stays outside
- **build without a database** (task 008: Coolify builds without `DATABASE_URL`): a cached function called from a
  part that Next.js prerenders would run the query at `npm run build`. Every call stays behind request data, as
  now: the list after `searchParams`, the detail after `params` in `<Suspense>`, the footer after `connection()`
  (keep it, and update its comment). `npm run build` without a database is part of the check (C)
- `getDb()` stays lazy: nothing changes in `src/db/index.ts`

## B · The import clears the cache
- `importEvents()` calls `revalidateTag("events", { expire: 0 })` after its transaction succeeds (not when it fails or when the
  lock is taken: nothing changed then)
- a unit test: `revalidateTag` is called once after a successful import, not after a failed one (vitest mock of
  `next/cache`)

## C · Checks
- `npm run typecheck`, `npm test`, `npm run lint`, `npm run build` (without `DATABASE_URL`)
- dev: open `/en/events` twice; the 2nd time no query runs (checked with a temporary `console.log` in
  `queryEvents`, removed afterwards), run an import (`POST /api/events/fetch`), reload: the new events and the new footer date show
- note: in `npm run dev`, a code change (HMR) also empties the cache

## D · Prod
- after deploy, a visit, then the next n8n import: the footer date changes on the next visit
- 2026-12-02 20:32: prod runs v0.1.27 (task 033 is in since v0.1.22), the footer still says "December 1, 2026 at
  12:41 PM": no import since the deploy, so the check waits for the next one

## Docs
- `documentation/api-endpoints.md`: `GET /api/events` and `POST /api/events/fetch` (the import now clears the cache)
- `documentation/specs/website-specs.md`: status line
- `documentation/specs/mcp-specs.md` / `documentation/mcp-documentation.md`: one line, the tools read the same cache

# How it was built (2026-12-01)

## Files
| File | Change |
|---|---|
| `src/lib/events/cache.ts` (new) | `EVENTS_CACHE_TAG = "events"` and `cacheEventsData()` = `cacheTag("events")` + `cacheLife("hours")` |
| `src/lib/events/get-events.ts` | `"use cache"` + `cacheEventsData()` in `getEvents` and `getEvent` |
| `src/lib/venues/get-venues.ts` · `src/lib/import/last-import.ts` | the same in `getVenues` and `getLastImport` |
| `src/lib/import/import-events.ts` | `revalidateTag(EVENTS_CACHE_TAG, { expire: 0 })` after the transaction |
| `src/components/site-footer.tsx` | comment only: `connection()` stays (no query at build time) |
| `test/setup-next-cache.ts` (new) + `vitest.config.mts` | `next/cache` mocked in every test (see below) |
| `src/lib/import/import-events.test.ts` | 2 tests: `revalidateTag` once after a successful import, never when the lock is taken |

## A · The cached functions
One helper, so the four functions can't drift apart (a different tag would never be cleared by the import):
```ts
// src/lib/events/cache.ts
export const EVENTS_CACHE_TAG = "events";
export function cacheEventsData() {
  cacheTag(EVENTS_CACHE_TAG);
  cacheLife("hours"); // decision 1
}

// src/lib/events/get-events.ts
export async function getEvents(opts: EventQueryOptions): Promise<Event[]> {
  "use cache";        // must be the first statement of the function
  cacheEventsData();  // called inside the cached function: it labels THIS entry
  const { rows, sessionRows } = await queryEvents(opts);
  // … unchanged
}
```
`getLastImport()` returns a `Date`: allowed, a cached result is serialized like data sent to a Client Component,
which keeps `Date`s.

## B · The import clears the cache
```ts
// src/lib/import/import-events.ts
await getDb().transaction(async (tx) => { … });   // throws on failure / taken lock: we never get below
revalidateTag(EVENTS_CACHE_TAG, { expire: 0 });   // decision 2
```
`revalidateTag` may be called in a Route Handler: `importEvents()` runs inside `POST /api/events/fetch`.

## Tests: `next/cache` outside Next.js
`cacheTag()` / `cacheLife()` throw when they run outside a `"use cache"` scope, and for vitest `"use cache"` is just
a string (only the Next.js compiler turns it into a cache). So every test file would crash. `test/setup-next-cache.ts`
(a vitest `setupFiles` entry, runs in every worker) replaces the module:
```ts
vi.mock("next/cache", () => ({ cacheTag: vi.fn(), cacheLife: vi.fn(), revalidateTag: vi.fn() }));
```
The tests therefore read the database every time (what they want), and the import test checks the calls:
```ts
expect(revalidateTag).toHaveBeenCalledWith("events", { expire: 0 });
```

## C · Checks done
- `tsc`, `npm test` (180 ✅), `npm run lint` ✅
- `npm run build` with an unreachable `DATABASE_URL` ✅: nothing is queried at build time
- production build on the Mac (`next start -p 3100`, dev database), with a temporary `console.log` in
  `queryEvents` / `getLastImport` (removed afterwards):

  | step | database reads |
  |---|---|
  | 1st visit `/en/events` | 2 (`getLastImport`, `getEvents({ language: "en" })`) |
  | 2nd visit `/en/events` | 0 |
  | `GET /api/events?language=en` twice | 0 (same entry as the page) |
  | `GET /api/events?language=fr` | 1 (its own entry) |
  | `POST /api/events/fetch` (888 events) | – |
  | next visit `/en/events` | 2: new list, footer "updated on … 1:50 PM" = the import's time |
  | the visit after | 0 |
  | MCP `search_events` twice | 0 (5–6 ms each) |

# Decisions
1. **Time limit: `cacheLife("hours")`** (2026-12-01). Without an import, an entry is refreshed in the background after
   1 hour and never served older than 1 day. It only matters for data changed outside the import (an SQL fix in
   DBeaver, a migration): the site is then at most ~1 hour behind.
2. **The import clears the cache: `revalidateTag("events", { expire: 0 })`** (2026-12-01), called once the import's
   transaction has succeeded. `expire: 0` = no old list is served after that: the first visit after the import
   waits for the database (~40 ms) and already sees the new events, the next ones get them from the cache. The
   list and the footer's "Events updated on …" date always match.

# Open questions 🔲
3. **How often does n8n import** (once a day? several times?): information only, it doesn't change the design; it
   says how much the cache saves.
