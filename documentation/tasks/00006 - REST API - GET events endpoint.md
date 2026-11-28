# 00006 - REST API: `GET /api/events`

> **Rewritten on 2026-11-28 (the API reads the database, see `CLAUDE.md`):** this endpoint reads **PostgreSQL**, not the JSON files. Do it **after**
> task 00005: the tables must have been filled by at least one import.

> **Status: done on 2026-11-28** (except the comparison with the n8n endpoint, which needs real scraped files).
> Code: `src/lib/events/*` (`query.ts`, `to-api-event.ts`, `get-events.ts`, `params.ts`), `src/app/api/events/route.ts`.
> Differences from the samples below, found while implementing:
>
> - **Sort order:** the sample sorted on `first_start` with "no start time → last", which put a January exhibition
>   (date only) after May concerts. Now: sort by the event's **first day**, then by start time, then by id.
> - **Errors:** a database failure returns `503 {"error":"Service unavailable"}` (details in the server log), instead
>   of an empty `500`.
> - `parseLanguage()` (in `params.ts`) holds the `language` / `languages` rule, so it's unit tested.
>
> Verified on a production build: `?language=fr` gives French titles with per-event fallback, `?venue=AB` = `ab`,
> `?venue=../x` → `[]`, `Cache-Control: public, max-age=300`, no `null` in the JSON.

## High-level overview

An endpoint that queries the tables from task 00004, picks **one translation per event** for the requested language,
attaches the sessions, and returns the events sorted by date.

```
GET /api/events                       → all venues, language en
GET /api/events?language=fr           → all venues, French (fallback en → fr → nl per event)
GET /api/events?venue=ab&language=nl  → only Ancienne Belgique, Dutch
GET /api/events?venue=unknown         → []
```

**Response:** a bare JSON array of `Event` (no envelope), the **same shape as the existing n8n endpoint**
`GET /webhook/scraper/events`, so existing clients can switch without changes. We rebuild that shape from the rows.

```
 request ──▶ route.ts (read + sanitise query string)
               │
               ▼
          getEvents()  ── query 1: events + best translation ──▶ PostgreSQL
               │       ── query 2: sessions of those events  ──▶ PostgreSQL
               ▼
          toApiEvent() (rows → Event JSON, pure function, unit tested)
```

The logic is in `src/lib/events/` (plain TypeScript). The route file is a thin layer.

---

## The rules

1. **One translation per event**: requested language first, then `en`, `fr`, `nl`. With the database this is per
   **event** (not per venue file as before): if one event has no French text, it still shows in English.
2. **Only current events**: the same events as the latest scrape files contain. The import (task 00005) sets
   `last_seen_at = now` on every event it sees, and `scrape_files.imported_at = now` on every file. So an event is
   current when `last_seen_at` ≥ the latest `imported_at` of its venue. Events that left the site stay in the table
   (users may have liked them) but aren't returned.
3. **Sort** by `first_start`, events without a start last.
4. **Sanitise input**: lowercase, keep only `[a-z0-9-]`. Drizzle sends values as **query parameters** (`$1`, `$2`),
   never pasted into the SQL text, so SQL injection isn't possible anyway. Sanitising is still useful: it makes
   `?venue=AB` and `?venue=ab` the same.
5. **Leave unknown keys out** of the JSON: a `NULL` column becomes a missing key, never `null` or `""` (same rule as
   the scrapers).

---

## The SQL first (to understand what Drizzle does)

Query 1, for `language=fr`:

```sql
SELECT DISTINCT ON (e.id)
       e.*, t.language AS text_language, t.title, t.subtitle, t.description, t.url, t.tags
FROM events e
JOIN event_translations t ON t.event_id = e.id
WHERE e.last_seen_at >= (SELECT max(sf.imported_at) FROM scrape_files sf WHERE sf.venue_code = e.venue_code)
  -- AND e.venue_code = 'ab'                        (only when ?venue= is given)
ORDER BY e.id, array_position(ARRAY['fr','en','nl'], t.language::text);
```

New PostgreSQL things here:

- **`DISTINCT ON (e.id)`** (PostgreSQL only): keep **the first row of each group** of rows with the same `e.id`.
  "First" is decided by the `ORDER BY`, which must start with the same column(s). The join gives one row per
  translation (up to 3 per event); `DISTINCT ON` keeps one.
- **`array_position(array, value)`** returns the index of `value` in the array (1, 2, 3…). Sorting on it puts the
  preferred language first. `t.language` is `char(2)`, so we cast it to `text` to match the array type.
- The `WHERE … (SELECT max(…) …)` is a **correlated subquery**: it runs "for each row of `e`". PostgreSQL turns it
  into something efficient; `scrape_files` has ~25 rows anyway.

Query 2: `SELECT * FROM sessions WHERE event_id = ANY($1) ORDER BY event_id, position;` with `$1` the list of ids.

> Why 2 queries and not one big join? Joining sessions too would repeat every event column once per session.
> Two simple queries are easier to read and the result is small.

---

## Implementation

`languageOrder()` comes from `src/lib/languages.ts`, created in task 00005.

### `src/lib/events/query.ts`: the two queries

```ts
import { and, asc, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { events, eventTranslations, scrapeFiles, sessions } from "@/db/schema";
import { languageOrder } from "@/lib/languages";

export async function queryEvents(opts: { language: string; venue?: string }) {
  const order = languageOrder(opts.language);
  // ARRAY['fr','en','nl'], each value sent as a parameter
  const orderArray = sql`ARRAY[${sql.join(order.map((l) => sql`${l}`), sql`, `)}]::text[]`;

  const latestImport = sql`(
    select max(${scrapeFiles.importedAt}) from ${scrapeFiles}
    where ${scrapeFiles.venueCode} = ${events.venueCode}
  )`;

  const rows = await db
    .selectDistinctOn([events.id], {
      event: events,
      text: {
        title: eventTranslations.title,
        subtitle: eventTranslations.subtitle,
        description: eventTranslations.description,
        url: eventTranslations.url,
        tags: eventTranslations.tags,
      },
    })
    .from(events)
    .innerJoin(eventTranslations, eq(eventTranslations.eventId, events.id))
    .where(and(
      gte(events.lastSeenAt, latestImport),
      opts.venue ? eq(events.venueCode, opts.venue) : undefined, // `and()` ignores undefined
    ))
    .orderBy(events.id, sql`array_position(${orderArray}, ${eventTranslations.language}::text)`);

  const ids = rows.map((r) => r.event.id);
  const sessionRows = ids.length
    ? await db.select().from(sessions)
        .where(inArray(sessions.eventId, ids))
        .orderBy(asc(sessions.eventId), asc(sessions.position))
    : [];

  return { rows, sessionRows };
}
```

> Tip: in dev, `drizzle(pool, { logger: true })` (task 00003) prints every SQL query Drizzle sends. Compare it with the
> SQL above.

### `src/lib/events/to-api-event.ts`: rows → `Event` JSON (pure function)

```ts
import type { Event, Session } from "@/types/events-entities";
import type { events, sessions } from "@/db/schema";

type EventRow = typeof events.$inferSelect;     // the TypeScript type of one row, generated from the schema
type SessionRow = typeof sessions.$inferSelect;
type TextRow = { title: string; subtitle: string | null; description: string | null; url: string; tags: string[] | null };

/** Removes keys whose value is null or undefined: unknown = key left out. */
function compact<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined)) as T;
}

/** PostgreSQL `time` comes back as "20:00:00"; the API uses "20:00". */
const hhmm = (t: string | null) => (t ? t.slice(0, 5) : null);

export function toApiSession(s: SessionRow): Session {
  return compact({
    start: s.startRaw,          // the original string, offset included ("2026-12-01T20:00:00+01:00")
    end: s.endRaw,
    date: s.date,
    time: hhmm(s.time),
    doors: hhmm(s.doors),
    room: s.room,
    status: s.status,
    ticketUrl: s.ticketUrl,
    prices: s.prices,
    attributes: s.attributes,
    participants: s.participants,
  }) as Session;
}

export function toApiEvent(e: EventRow, text: TextRow, sessionRows: SessionRow[]): Event {
  return compact({
    id: e.id,
    title: text.title,
    subtitle: text.subtitle,
    url: text.url,
    category: e.category,
    thumbnail: e.thumbnail,
    image: e.image,
    description: text.description,
    tags: text.tags,
    language: e.performanceLanguage,
    location: compact({
      venue: e.locationVenue,
      city: e.city,
      address: e.address,
      geo: e.lat !== null && e.lng !== null ? { lat: e.lat, lng: e.lng } : null,
    }),
    details: e.details,
    sessions: sessionRows.map(toApiSession),
  }) as Event;
}
```

> Why `start_raw` / `end_raw`: a `timestamptz` column stores an **instant** and gives it back in UTC
> (`2026-12-01T19:00:00.000Z`). The original `+01:00` offset is lost. To return exactly what the scraper wrote, the
> import keeps the original string too (task 00004 / 00005). `start_at` / `end_at` are for sorting and filtering.

### `src/lib/events/get-events.ts`: putting it together

```ts
import type { Event } from "@/types/events-entities";
import { queryEvents } from "./query";
import { toApiEvent } from "./to-api-event";

export async function getEvents(opts: { language: string; venue?: string }): Promise<Event[]> {
  const { rows, sessionRows } = await queryEvents(opts);

  const sessionsByEvent = Map.groupBy(sessionRows, (s) => s.eventId); // Node 21+

  return rows
    // DISTINCT ON forced "ORDER BY id"; now sort by date, no date → last
    .sort((a, b) =>
      (a.event.firstStart?.getTime() ?? Infinity) - (b.event.firstStart?.getTime() ?? Infinity))
    .map((r) => toApiEvent(r.event, r.text, sessionsByEvent.get(r.event.id) ?? []));
}
```

### `src/lib/events/params.ts`: input sanitising

```ts
/** Lowercase + keep [a-z0-9-] only. Empty → undefined. */
export function sanitize(value: string | null): string | undefined {
  const clean = value?.toLowerCase().replace(/[^a-z0-9-]/g, "");
  return clean || undefined;
}
```

### `src/app/api/events/route.ts`: the HTTP layer

```ts
import type { NextRequest } from "next/server";
import { getEvents } from "@/lib/events/get-events";
import { sanitize } from "@/lib/events/params";

// No `export const dynamic` / `export const runtime` here: Next 16 with Cache Components (on by default)
// removed them and fails the build if they're present (see task 00002). Reading `request.nextUrl.searchParams`
// is request data, which already makes this handler run on every request, on Node.js (needed by `pg`).

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;

  // `languages` is accepted as an alias, like the n8n endpoint
  let language = sanitize(params.get("language") ?? params.get("languages")) ?? "en";
  if (!/^[a-z]{2}$/.test(language)) language = "en";
  const venue = sanitize(params.get("venue"));

  const events = await getEvents({ language, venue });

  return Response.json(events, {
    headers: { "Cache-Control": "public, max-age=300" }, // see LATER - abuse protection.md
  });
}
```

> Why this matters: Next.js **prerenders** a GET route at build time when it doesn't read any request data, and serves
> that frozen result (and at build time there is no database). This handler reads the query string, so it is dynamic.
> A GET handler that reads nothing from the request must call `await connection()` (from `next/server`) first, like
> `/api/health` in task 00002. (Older Next.js versions used `export const dynamic = "force-dynamic"` for this.)

### Tests

- **Unit** (`to-api-event.test.ts`, no database): `NULL` columns → keys left out; `"20:00:00"` → `"20:00"`;
  `lat`/`lng` null → no `geo`; `start` is the raw string.
- **Integration** (local Docker database): import the sample files with task 00005, then
  - `language=fr` returns French titles, and an event that only exists in `en` still appears;
  - run the import again **without** one event in the file → that event disappears from `GET` but is still in
    `select * from events`.

---

## Extra filters (later, and reused by the website + MCP)

The docs suggest `category`, `city`, `dateFrom` / `dateTo`, `status`, `q`. With the database they're extra
conditions in the `and(…)`, using the indexes from task 00004:

```ts
opts.category ? eq(events.category, opts.category) : undefined,
opts.dateFrom ? gte(events.lastDate, opts.dateFrom) : undefined,      // "still on after this day"
opts.q ? sql`${eventTranslations.title} ilike ${"%" + opts.q + "%"}` : undefined,
```

Add them only when needed, so the default response stays the same as the n8n one. When the website and the MCP
need the same filters, they call `getEvents()` directly (no HTTP round trip).

## Done when

- [ ] Same events as the n8n endpoint for the same `venue` / `language` (compare with `curl … | jq length` and
      `jq '.[0]'`)
- [x] An event missing in the requested language falls back to `en` / `fr` / `nl`
- [x] Events no longer in the latest scrape aren't returned
- [x] `venue=../x` returns `[]`
- [x] Unit tests pass (and the integration tests, against `bel_events_test`)
