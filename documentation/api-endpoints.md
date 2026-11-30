# API endpoints

Reference of every API endpoint, describing them **as they are now**. Every endpoint lives under `/api`
(decision D2: `/events` is the website page). Each one is a Next.js Route Handler in `src/app/api/.../route.ts`.

Base URL in the examples: dev = `http://localhost:3000` (`npm run dev`). In prod, replace it with the Coolify domain.

| Method | Path                | Auth         | Purpose                                         |
|--------|---------------------|--------------|-------------------------------------------------|
| GET    | `/api/health`       | none         | is the app up, and can it reach the database?   |
| GET    | `/api/events`       | none         | the current events, as a bare array of `Event`  |
| POST   | `/api/events/fetch` | Bearer token | import the scraped json files into PostgreSQL   |

Errors are JSON `{ "error": "<short message>" }`. The details go to the server log only, never to the caller.

---

## `GET /api/health`

- route file: `src/app/api/health/route.ts`
- says whether the app runs **and** can reach PostgreSQL (it runs `select now()`). Used by Coolify's health
  check, n8n, and you.
- auth: none
- params: none
- not cached: every call runs on a real request (`connection()`), so `time` is the current time

### Response

| Status | When                              | Body                                                                                              |
|--------|-----------------------------------|---------------------------------------------------------------------------------------------------|
| `200`  | app and database OK               | `{ "ok": true, "env": "development", "time": "<ISO>", "db": { "ok": true, "time": "<db now()>" } }` |
| `503`  | database unreachable              | `{ "ok": false, "env": "development", "time": "<ISO>", "db": { "ok": false } }`                    |

- `env` = `APP_ENV` (`development` on the Mac, `production` on Coolify)
- `db.time` is PostgreSQL's `now()` as text (e.g. `"2026-11-28 08:50:19.54+00"`)

```json
{ "ok": true, "env": "development", "time": "2026-11-28T08:50:19.540Z",
  "db": { "ok": true, "time": "2026-11-28 08:50:19.54+00" } }
```

### curl

```bash
curl -i http://localhost:3000/api/health
```

---

## `GET /api/events`

- route file: `src/app/api/events/route.ts` (logic in `src/lib/events/get-events.ts`, task 006; `category` / `q`
  filters in `src/lib/events/filter-events.ts`, task 011, `when` in `src/lib/events/date-range.ts`, task 021, shared with the `/events` page; `from` / `to` parsed by
  `parseDate` in `src/lib/events/params.ts`)
- returns the **current** events from PostgreSQL: the events seen by the latest import of their venue. Events that
  left the venue's site stay in the database but aren't returned.
- same JSON shape as the n8n endpoint `GET /webhook/scraper/events`: a **bare array** of `Event`
  (type in `src/types/events-entities.ts`)
- sorted by first day, then first start time, then `id`
- auth: none

### Query parameters

| Name        | Type   | Required | Default    | Allowed values / behaviour                                                                                       |
|-------------|--------|----------|------------|------------------------------------------------------------------------------------------------------------------|
| `venue`     | string | no       | all venues | venue code, e.g. `ab`, `botanique`. Lowercased, characters other than `[a-z0-9-]` removed. Unknown code → `[]` |
| `language`  | string | no       | `en`       | 2-letter code (`en`, `fr`, `nl`). Anything else → `en`. Alias: `languages` (like the n8n endpoint)              |
| `category`  | string | no       | all        | `concert`, `movie`, `theatre`, `comedy`, `dance`, `exhibition`, `festival`, `workshop`, `other` (case-insensitive). Unknown value → ignored (all categories) |
| `q`         | string | no       | no search  | free text, trimmed, max 100 characters. **Every** word must appear (any order) in title, subtitle, description or tags of the returned translation. Ignores case and accents (`theatre` finds `Théâtre`) |
| `when`      | string | no       | all time   | `today` = today only (task 023), `week` = today → Sunday, `month` = today → last day of the month (today in Belgium, `Europe/Brussels`). An event matches when one of its sessions falls in that period; a session with an `end` (exhibition) matches while it runs. Anything else → ignored (all time). Task 021 |
| `from`      | date   | no       | no limit   | first day, `YYYY-MM-DD` (e.g. `2026-12-01`), included. An event matches when one of its sessions is on or after that day (a running exhibition matches too). Not a real day (`2026-02-30`) or another format → ignored. With `from` and/or `to`, `when` is ignored |
| `to`        | date   | no       | no limit   | last day, `YYYY-MM-DD`, included. Same rules as `from`. `from` after `to` → `[]` |

Language fallback, **per event**: the requested language first, then `en` → `fr` → `nl`. Example: `language=fr` uses
the French text when the event has one, otherwise English, otherwise Dutch. Only title, subtitle, description, url
and tags are translated.

### Response

| Status | When                     | Body                                  | Headers                          |
|--------|--------------------------|---------------------------------------|----------------------------------|
| `200`  | OK (also when no event)  | `Event[]` (can be `[]`)               | `Cache-Control: public, max-age=300` (5 minutes) |
| `503`  | database query failed    | `{ "error": "Service unavailable" }`  |                                  |

```json
[
  {
    "id": "ab:some-band-2026",
    "category": "concert",
    "title": "Some Band",
    "subtitle": "+ support",
    "url": "https://www.abconcerts.be/...",
    "thumbnail": "https://.../thumb.jpg",
    "tags": ["Indie Rock"],
    "location": { "venue": "Ancienne Belgique", "city": "Brussels" },
    "sessions": [
      { "start": "2026-12-03T20:00:00+01:00", "date": "2026-12-03", "time": "20:00", "doors": "19:00",
        "status": "available", "ticketUrl": "https://..." }
    ]
  }
]
```

(No empty fields: unknown values are left out, never `""` or `[]`.)

### curl

```bash
# all venues, English
curl http://localhost:3000/api/events

# one venue, French (with fallback to en → nl per event)
curl "http://localhost:3000/api/events?venue=ab&language=fr"

# only concerts with "jazz" in the text
curl "http://localhost:3000/api/events?category=concert&q=jazz"

# concerts this week
curl "http://localhost:3000/api/events?category=concert&when=week"

# everything on today
curl "http://localhost:3000/api/events?when=today"

# everything between 1 and 31 December 2026 (both included)
curl "http://localhost:3000/api/events?from=2026-12-01&to=2026-12-31"

# from Christmas on, no end date
curl "http://localhost:3000/api/events?from=2026-12-25"

# pretty-print and count (needs jq)
curl -s "http://localhost:3000/api/events?venue=botanique" | jq length
```

---

## `POST /api/events/fetch`

- route file: `src/app/api/events/fetch/route.ts` (logic in `src/lib/import/import-events.ts`, task 005)
- reads every `scraped-events-<language>-<venue>.json` in `EVENTS_DATA_DIR` and upserts them into PostgreSQL, in one
  transaction. The **only** code that reads the json files. Called by n8n at the end of the scrape loop.
- a command, not "store this resource", hence `POST` (decision D3)
- only one import at a time (PostgreSQL advisory lock): a second call during an import gets `409`
- may take a while: `maxDuration = 300` seconds
- auth: `Authorization: Bearer <EVENTS_FETCH_TOKEN>` (env variable, see `.env.example`; compared in constant time)

### Parameters

None: no query string, no body. What gets imported is decided by the files in `EVENTS_DATA_DIR`
(Mac: `./data/shared`, prod: `/data/shared`).

### Response

| Status | When                                   | Body                                   |
|--------|----------------------------------------|----------------------------------------|
| `200`  | import done                            | `ImportResult` (below)                 |
| `401`  | header missing or wrong token          | `{ "error": "Unauthorized" }`          |
| `409`  | another import is already running      | `{ "error": "Import already running" }` |
| `500`  | import failed (transaction rolled back) | `{ "error": "Import failed" }`        |

`ImportResult`:

| Field           | Type     | Meaning                                                           |
|-----------------|----------|-------------------------------------------------------------------|
| `files`         | number   | files imported                                                    |
| `events`        | number   | distinct events imported                                          |
| `skippedFiles`  | string[] | file names that couldn't be read or validated                     |
| `skippedEvents` | number   | invalid events left out (details in the server log)               |
| `durationMs`    | number   | how long the import took                                          |

```json
{ "files": 6, "events": 214, "skippedFiles": [], "skippedEvents": 0, "durationMs": 1830 }
```

### curl

```bash
# token from .env.local (dev)
TOKEN=$(grep '^EVENTS_FETCH_TOKEN=' .env.local | cut -d= -f2-)
curl -i -X POST http://localhost:3000/api/events/fetch \
  -H "Authorization: Bearer $TOKEN"

# without the token → 401
curl -i -X POST http://localhost:3000/api/events/fetch
```
