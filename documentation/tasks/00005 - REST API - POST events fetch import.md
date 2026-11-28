# 00005 - REST API: `POST /api/events/fetch` (import into PostgreSQL)

> **Status: done on 2026-11-28.** Code: `src/lib/auth.ts`, `src/lib/languages.ts`, `src/lib/import/*`,
> `src/app/api/events/fetch/route.ts`. Differences from the samples below, found while implementing:
>
> - **One bad event no longer fails the whole import.** The sample inserted every event as-is: one event with an
>   unknown category (a new one added to a scraper) or without sessions would make PostgreSQL reject the insert and
>   roll back **everything**. `invalidReason()` (in `map-event.ts`) checks each event first; invalid ones are skipped,
>   logged, and counted in a new response field **`skippedEvents`**.
> - The token check requires the `Bearer ` prefix (the sample also accepted a bare token).
> - `skippedFiles` lists file **names**, not full paths (no server paths in responses).
> - The events upsert updates **every** column except `first_seen_at` (the sample showed a partial list).
> - Tests run against a **separate test database** `bel_events_test` (see "Tests" below).
>
> Verified: 401 without / with a wrong token, 200 with the counts, two parallel calls → one `409`, a second import
> gives the same rows.

## High-level overview

A protected endpoint that reads **all** scraped JSON files and writes them into the tables from task 00004.

This is the **only** code that reads the files: `GET /api/events` (task 00006), the website and the
future MCP all read the database. So the file-reading helpers live here (step 2).

```
POST /api/events/fetch
Authorization: Bearer <EVENTS_FETCH_TOKEN>

200 { "files": 25, "events": 1432, "skippedFiles": ["scraped-events-fr-xyz.json"], "skippedEvents": 0, "durationMs": 1830 }
401 { "error": "Unauthorized" }             missing or wrong token
409 { "error": "Import already running" }
```

- **Auth:** a token hardcoded in `.env` (`EVENTS_FETCH_TOKEN`), sent as `Authorization: Bearer …`.
- **Idempotent:** running it twice gives the same database content. We use **upserts** (insert, or update if the row
  already exists).
- **Atomic:** everything happens in **one transaction**. If something fails halfway, nothing is changed.
- **Who calls it:** at the end of the n8n `scraper - events - loop`, an *HTTP Request* node calls it, so the database
  is refreshed right after each scrape. You can also call it by hand.

Why POST and not PUT:

- **PUT** means "store the body I'm sending **at this URL**, replacing what's there". The client sends the resource.
  Example: `PUT /api/users/42` with the full user in the body.
- **POST** means "process this request". It is the usual verb for **actions / commands** that cause side effects.

Our endpoint sends **no body**: it tells the server "go read the files and update the database". That's a command,
so **POST**. (Calling it twice gives the same result, which is nice, but that doesn't make it a PUT.)

---

## Steps in more detail

### 1. Checking the token

```ts
// src/lib/auth.ts
import { timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

export function hasValidToken(request: Request): boolean {
  const header = request.headers.get("authorization") ?? "";
  const sent = Buffer.from(header.replace(/^Bearer\s+/i, ""));
  const expected = Buffer.from(env.eventsFetchToken);
  // timingSafeEqual: a normal `===` stops at the first wrong character, so an attacker could guess the token
  // character by character by measuring response times. This compares in constant time.
  return sent.length === expected.length && timingSafeEqual(sent, expected);
}
```

Token rules: at least 32 random bytes (`openssl rand -hex 32`), only in `.env` files that are never committed, and
the endpoint only reachable over **HTTPS** (otherwise the token travels in clear text).

### 2. Finding and reading the files

#### Where the files are: `EVENTS_DATA_DIR`

The import reads **one folder**, set by the environment variable **`EVENTS_DATA_DIR`** (read in `src/lib/env.ts`).
It takes every file in that folder whose name matches `scraped-events-<language>-<venue>.json`, the same names n8n
writes (`/data/shared/scraped-events-{{ language }}-cirque-royal.json` in the `cirque-royal` workflow).

| Where | `EVENTS_DATA_DIR` | Set in | The folder is |
|---|---|---|---|
| Your Mac (`npm run dev`) | `./data/shared` | `.env.local` | `<repo>/data/shared/`, ignored by git (`/data` in `.gitignore`) |
| Tests (`npm test`) | `./test/fixtures/scraped` | `.env.test` | small hand-written files, committed |
| Prod (Coolify) | `/data/shared` (also the default when the variable is missing) | Coolify env variables | n8n's volume, mounted into the app container (task 00008) |

- A **relative** path (`./data/shared`) is relative to the folder you start the app from: the repo root with
  `npm run dev`. An **absolute** path works too, e.g. a folder you sync from the VPS:
  `EVENTS_DATA_DIR=/Users/<you>/Downloads/scraped`.
- After changing `.env.local`, `next dev` reloads it by itself ("Reload env: .env.local" in the terminal).

**Getting real files on your Mac.** The files live in n8n's Docker volume on the VPS. Copy them out of the n8n
container, then to your Mac:

```bash
# on the VPS: find the n8n container, copy its /data/shared to a temporary folder
docker ps --format '{{.Names}}' | grep -i n8n
docker cp <n8n-container>:/data/shared/. /tmp/scraped/

# on the Mac, from the repo root: empty the local folder (it may hold test files), then download
rm -f data/shared/scraped-events-*.json
scp 'vps:/tmp/scraped/scraped-events-*.json' data/shared/

# import them into the dev database (token: EVENTS_FETCH_TOKEN in .env.local)
curl -X POST localhost:3000/api/events/fetch -H "Authorization: Bearer <token>"
```

Remove `/tmp/scraped/` on the VPS afterwards (`rm -rf /tmp/scraped`).

The rules (from `events-documentation.md` §5):

- **Find files**: list the folder and keep names matching `^scraped-events-([a-z]{2})-([a-z0-9-]+)\.json$`. Don't
  hard-code the venue list: a new venue appears when its file appears.
- **Parse safely**: a broken file is skipped (and reported in `skippedFiles`), it must not stop the import. Older
  files wrap the envelope in an array `[ { … } ]`: accept both.

```ts
// src/lib/import/scrape-files.ts
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { ScrapeResult } from "@/types/events-entities";
import { env } from "@/lib/env";

const FILE_RE = /^scraped-events-([a-z]{2})-([a-z0-9-]+)\.json$/;

export interface ScrapeFile {
  language: string;
  venue: string;
  filePath: string;
}

export async function listScrapeFiles(dir = env.eventsDataDir): Promise<ScrapeFile[]> {
  const names = await readdir(dir);
  return names.flatMap((name) => {
    const m = FILE_RE.exec(name);
    return m ? [{ language: m[1], venue: m[2], filePath: path.join(dir, name) }] : [];
  });
}

/** Returns null when the file can't be read, isn't a valid envelope, or has an unknown schemaVersion. */
export async function readScrapeFile(filePath: string): Promise<ScrapeResult | null> {
  try {
    const raw: unknown = JSON.parse(await readFile(filePath, "utf8"));
    const data = (Array.isArray(raw) ? raw[0] : raw) as ScrapeResult | undefined;
    if (!data || !Array.isArray(data.events)) return null;
    if (data.schemaVersion !== 1) {
      console.warn(`[import] unknown schemaVersion in ${filePath}`);
      return null;
    }
    return data;
  } catch (err) {
    console.warn(`[import] skipping unreadable file ${filePath}:`, err);
    return null;
  }
}
```

The file names come from `readdir`, never from user input, so there is no path-traversal risk here.

Also create the language order, used here and by `GET` (task 00006):

```ts
// src/lib/languages.ts
export const FALLBACK_LANGUAGES: readonly string[] = ["en", "fr", "nl"];

/** Requested language first, then the fallbacks, without duplicates. */
export function languageOrder(language: string): string[] {
  return [language, ...FALLBACK_LANGUAGES.filter((l) => l !== language)];
}
```

### 3. Mapping one JSON event to rows (pure function, unit tested)

```ts
// src/lib/import/map-event.ts
import type { Event } from "@/types/events-entities";

const isDateOnly = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const toTimestamp = (s?: string) => (s && !isDateOnly(s) ? new Date(s) : null);

export function mapEvent(e: Event, venueCode: string, language: string, now: Date) {
  const starts = e.sessions.map((s) => toTimestamp(s.start)).filter((d): d is Date => d !== null);
  const lastDate = e.sessions
    .map((s) => (s.end ?? s.date).slice(0, 10))
    .sort()
    .at(-1)!;

  return {
    event: {
      id: e.id,
      venueCode,
      category: e.category,
      locationVenue: e.location.venue,
      city: e.location.city,
      address: e.location.address ?? null,
      lat: e.location.geo?.lat ?? null,
      lng: e.location.geo?.lng ?? null,
      image: e.image ?? null,
      thumbnail: e.thumbnail ?? null,
      performanceLanguage: e.language ?? null,
      details: e.details ?? null,
      firstStart: starts.length ? new Date(Math.min(...starts.map(Number))) : null,
      lastDate,
      lastSeenAt: now,
    },
    translation: {
      eventId: e.id,
      language,
      title: e.title,
      subtitle: e.subtitle ?? null,
      description: e.description ?? null,
      url: e.url,
      tags: e.tags ?? null,
    },
    sessions: e.sessions.map((s, position) => ({
      eventId: e.id,
      position,
      startRaw: s.start,
      startAt: toTimestamp(s.start),
      date: s.date,
      endRaw: s.end ?? null,
      endAt: toTimestamp(s.end),
      endDate: s.end ? s.end.slice(0, 10) : null,
      time: s.time ?? null,
      doors: s.doors ?? null,
      room: s.room ?? null,
      status: s.status,
      ticketUrl: s.ticketUrl ?? null,
      prices: s.prices ?? null,
      attributes: s.attributes ?? null,
      participants: s.participants ?? null,
    })),
  };
}
```

Note the `?? null` everywhere: the JSON leaves unknown keys **out** (never `""`), and in the database "unknown" is
`NULL`.

### 4. The import itself

```ts
// src/lib/import/import-events.ts
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { events, eventTranslations, scrapeFiles, sessions, venues } from "@/db/schema";
import { FALLBACK_LANGUAGES } from "@/lib/languages";
import { listScrapeFiles, readScrapeFile } from "./scrape-files";
import { mapEvent } from "./map-event";

export async function importEvents() {
  const started = Date.now();
  const now = new Date();

  // en first, then fr, nl: the first file that contains an event provides its sessions
  const files = (await listScrapeFiles()).sort(
    (a, b) => FALLBACK_LANGUAGES.indexOf(a.language) - FALLBACK_LANGUAGES.indexOf(b.language),
  );

  const skippedFiles: string[] = [];
  const sessionsDone = new Set<string>();
  let eventCount = 0;

  await db.transaction(async (tx) => {
    // Lock: if a second import starts, it fails right away instead of running at the same time.
    const lock = await tx.execute(sql`select pg_try_advisory_xact_lock(424242) as ok`);
    if (!lock.rows[0].ok) throw new ImportRunningError();

    for (const file of files) {
      const data = await readScrapeFile(file.filePath);
      if (!data) { skippedFiles.push(file.filePath); continue; }

      await tx.insert(venues)
        .values({ code: file.venue, name: data.sourceName, sourceUrl: data.sourceUrl, categories: data.categories })
        .onConflictDoUpdate({
          target: venues.code,
          set: { name: data.sourceName, sourceUrl: data.sourceUrl, categories: data.categories, updatedAt: now },
        });
      // (later: venues.categories became an event_category[]; the import now passes knownCategories(data.categories),
      //  which drops values the enum doesn't know instead of letting PostgreSQL roll back the whole import)

      for (const e of data.events) {
        const row = mapEvent(e, file.venue, file.language, now);

        // UPSERT = INSERT … ON CONFLICT (id) DO UPDATE SET …
        // `excluded` is PostgreSQL's name for "the row we tried to insert".
        await tx.insert(events).values(row.event).onConflictDoUpdate({
          target: events.id,
          set: {
            category: sql`excluded.category`,
            city: sql`excluded.city`,
            locationVenue: sql`excluded.location_venue`,
            image: sql`excluded.image`,
            thumbnail: sql`excluded.thumbnail`,
            details: sql`excluded.details`,
            firstStart: sql`excluded.first_start`,
            lastDate: sql`excluded.last_date`,
            lastSeenAt: now,
            // …the other columns, except first_seen_at (kept from the first import)
          },
        });

        await tx.insert(eventTranslations).values(row.translation).onConflictDoUpdate({
          target: [eventTranslations.eventId, eventTranslations.language],
          set: {
            title: sql`excluded.title`, subtitle: sql`excluded.subtitle`,
            description: sql`excluded.description`, url: sql`excluded.url`, tags: sql`excluded.tags`,
          },
        });

        // Sessions have no stable id: replace them all, from the first language that has this event.
        if (!sessionsDone.has(e.id)) {
          await tx.delete(sessions).where(sql`${sessions.eventId} = ${e.id}`);
          if (row.sessions.length) await tx.insert(sessions).values(row.sessions);
          sessionsDone.add(e.id);
          eventCount++;
        }
      }

      await tx.insert(scrapeFiles).values({
        venueCode: file.venue, language: file.language, scrapedAt: new Date(data.scrapedAt),
        eventCount: data.count, schemaVersion: data.schemaVersion, importedAt: now,
      }).onConflictDoUpdate({
        target: [scrapeFiles.venueCode, scrapeFiles.language],
        set: { scrapedAt: sql`excluded.scraped_at`, eventCount: sql`excluded.event_count`,
               schemaVersion: sql`excluded.schema_version`, importedAt: now },
      });
    }
  });

  return { files: files.length - skippedFiles.length, events: eventCount, skippedFiles, durationMs: Date.now() - started };
}

export class ImportRunningError extends Error {}
```

**Things to notice:**

- **Transaction:** every `tx.…` call runs inside `BEGIN … COMMIT`. If any line throws, Drizzle runs `ROLLBACK` and
  the database is exactly as it was before.
- **Advisory lock:** `pg_try_advisory_xact_lock(n)` is a lock with a number we pick, which has no meaning for
  PostgreSQL. It is released automatically at the end of the transaction. It stops n8n and a manual call from
  importing at the same time.
- **Events that disappeared** from the site are not deleted: their `last_seen_at` stays old. Users may have
  liked them. Queries for "current" events filter on `last_date >= current_date`.
- **Performance:** this inserts row by row (~1500 events × a few queries: a few seconds). That's fine once a day.
  If it gets slow, batch the `values([...])` per file.
- A file whose `schemaVersion` isn't `1` is skipped by `readScrapeFile` (step 2): a new format must not corrupt the
  tables.
- `last_seen_at` and `scrape_files.imported_at` get the **same** `now`: that's how `GET` (task 00006) knows which events
  are in the latest scrape.

### 5. The route

```ts
// src/app/api/events/fetch/route.ts
import { hasValidToken } from "@/lib/auth";
import { importEvents, ImportRunningError } from "@/lib/import/import-events";

// No `dynamic` / `runtime` exports: removed with Cache Components in Next 16 (see task 00002).
// POST handlers are never prerendered, and the default runtime is already Node.js (needed by `pg` and `fs`).
export const maxDuration = 300; // seconds

export async function POST(request: Request) {
  if (!hasValidToken(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    return Response.json(await importEvents());
  } catch (err) {
    if (err instanceof ImportRunningError) {
      return Response.json({ error: "Import already running" }, { status: 409 });
    }
    console.error("[import] failed", err);
    return Response.json({ error: "Import failed" }, { status: 500 }); // never leak the error details
  }
}
```

### 6. Calling it

```bash
curl -X POST http://localhost:3000/api/events/fetch -H "Authorization: Bearer $EVENTS_FETCH_TOKEN"
```

In n8n, at the end of `scraper - events - loop`: an **HTTP Request** node, method `POST`, URL
`http://bel-events-app:3000/api/events/fetch` (Docker network name, see task 00008), header
`Authorization: Bearer …` stored as an n8n **credential** (Header Auth), not typed in the node.

---

## Tests

**How they run** (`npm test`): unit tests need nothing; the import and route tests use a real database.

| File | Role |
|---|---|
| `.env.test` (committed, no secret) | `DATABASE_URL` → **`bel_events_test`**, a second database in the same Docker container, so the tests never touch your dev data. Also a test token and `EVENTS_DATA_DIR=./test/fixtures/scraped` |
| `test/global-setup.ts` | once before all tests: creates `bel_events_test` if needed and applies the migrations from `./drizzle` |
| `test/setup-env.ts` | in every test worker: loads `.env.test` like Next.js does (vitest sets `NODE_ENV=test`, so `.env.local` is **not** read) |
| `test/db.ts` | `resetDatabase()` (TRUNCATE every table before each test), `countRows()` |
| `test/fixtures/scraped/` | small files in the real format: a missing French translation, a date-only start, an exhibition, an array-wrapped file, a broken file, an event with an unknown category, a non-matching file name |
| `vitest.config.mts` | `fileParallelism: false`: the test files share one database, so they run one after the other |

In CI (task 00009) the real `DATABASE_URL` environment variable overrides `.env.test`: same tests, throwaway database.

**What they cover:**


- `readScrapeFile` with a temp folder: valid file, array-wrapped file, broken file (→ `null`), `schemaVersion: 2`
  (→ `null`).
- `mapEvent`: date-only `start` → `startAt = null`; exhibition `end` → `lastDate`; missing optional fields → `null`.
- `hasValidToken`: no header, wrong token, right token.
- Integration (against the local Docker database): import twice and check the row counts are the same both times
  (idempotency).

## Done when

- [x] Without the token or with a wrong one → `401`, and nothing is written
- [x] With the token → tables filled, response gives the counts
- [x] Running it twice doesn't duplicate anything
- [x] Two parallel calls → one gets `409`
- [x] `select count(*) from events` ≈ number of distinct ids across the files
