# API endpoints

Reference of every API endpoint, describing them **as they are now**. Every endpoint lives under `/api`
(decision D2: `/events` is the website page). Each one is a Next.js Route Handler in `src/app/api/.../route.ts`.

Base URL in the examples: dev = `http://localhost:3000` (`npm run dev`). In prod, replace it with the Coolify domain.

| Method | Path                | Auth         | Purpose                                         |
|--------|---------------------|--------------|-------------------------------------------------|
| GET    | `/api/health`       | none         | is the app up, and can it reach the database?   |
| GET    | `/api/events`       | none         | the current events, as a bare array of `Event`  |
| POST   | `/api/events/fetch` | Bearer token | import the scraped json files into PostgreSQL   |
| *      | `/api/auth/*`       | session cookie | login (Better Auth): send login mail, verify, session, log out |
| POST   | `/api/mcp`          | none (rate limited) | the MCP server: tools `search_events`, `get_event`, `list_venues` for AI assistants |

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

---

## `/api/auth/*` (login, task 013)

- route file: `src/app/api/auth/[...all]/route.ts` (one catch-all file, **Better Auth** routes the URLs itself;
  config in `src/lib/login/auth.ts`)
- used by the website's login, verify and profile pages; the mobile app will use the same endpoints later
- env variables: `BETTER_AUTH_SECRET` (signs the cookie), `BETTER_AUTH_URL` (address in the mail link), `SMTP_*`,
  `MAIL_FROM` (sending the mail)
- the session lives in the cookie `better-auth.session_token` (`HttpOnly`, `SameSite=Lax`, `Secure` in prod),
  30 days
- rate limit (prod only, per IP): 5 requests a minute on `sign-in/magic-link` and `magic-link/verify`, 100 per
  10 seconds on the others → `429`
- a `POST` sent with a cookie must come from our own site: Better Auth checks the `Origin` header against
  `BETTER_AUTH_URL` (protection against other sites posting forms with the user's cookie, CSRF) → `403`
  `{ "message": "Invalid origin", "code": "INVALID_ORIGIN" }`. Without a cookie (curl, the mobile app) no check.

Only the endpoints the site uses are listed; Better Auth has a few more (`/api/auth/list-sessions`,
`/api/auth/revoke-sessions`, `/api/auth/ok`…).

### `POST /api/auth/sign-in/magic-link`

Sends the login mail. Same answer whether the e-mail has an account or not (the first login creates it).

| Body field | Type | Required | Notes |
|---|---|---|---|
| `email` | string | yes | |
| `metadata.locale` | `en` / `fr` / `nl` | no, default `en` | language of the mail and of the verify page |
| `metadata.redirect` | string | no, default `/<locale>/events` | where to go after logging in; only a path on our site (`/…`), anything else falls back to the default |

The mail links to **our page** `/<locale>/login/verify?token=…&redirect=…` (not to an API URL), valid 15 minutes,
once.

| Status | When | Body |
|---|---|---|
| `200` | mail sent | `{ "status": true }` |
| `400` | invalid e-mail | `{ "message": "[body.email] Invalid email address", "code": "VALIDATION_ERROR" }` |
| `403` | sent with a cookie from another site | `{ "message": "Invalid origin", "code": "INVALID_ORIGIN" }` |
| `429` | too many requests | `{ "message": "Too many requests. Please try again later." }` |

```bash
curl -i -X POST http://localhost:3000/api/auth/sign-in/magic-link \
  -H "Content-Type: application/json" -H "Origin: http://localhost:3000" \
  -d '{"email":"you@example.be","metadata":{"locale":"fr","redirect":"/fr/events?venue=ab"}}'
# then read the mail in Mailpit: http://localhost:8025
```

### `GET /api/auth/magic-link/verify?token=…`

Checks the token, deletes it (single use), finds or creates the user, creates the session and sets the cookie.
**The website doesn't call this URL**: the "Log in" button of `/<locale>/login/verify` calls the same function on
the server (Server Action `src/app/[locale]/login/verify/actions.ts`), so a mail scanner opening the link can't use
it up.

| Status | When | Body |
|---|---|---|
| `200` | logged in (no `callbackURL`) | `{ "token": "…", "user": { "id", "email", … }, "session": { … } }` + `Set-Cookie` |
| `302` | token unknown, expired or used | redirect to `/?error=INVALID_TOKEN` (`Location: http://localhost:3000/?error=INVALID_TOKEN`) |

### `GET /api/auth/get-session`

Who is logged in? `null` for an anonymous visitor. (Server components use `getSession()` from
`src/lib/login/session.ts` instead, no HTTP round trip.)

```json
{ "session": { "id": "…", "userId": "…", "expiresAt": "2026-12-30T20:05:00.000Z", … },
  "user": { "id": "…", "email": "you@example.be", "emailVerified": true, "name": "", … } }
```

```bash
# with the cookie copied from the browser (DevTools → Application → Cookies)
curl -s http://localhost:3000/api/auth/get-session \
  -H "Cookie: better-auth.session_token=<value>"
```

### `POST /api/auth/sign-out`

Deletes the session row and the cookie. `200` `{ "success": true }`.

```bash
curl -i -X POST http://localhost:3000/api/auth/sign-out \
  -H "Origin: http://localhost:3000" -H "Cookie: better-auth.session_token=<value>"
```

---

## `POST /api/mcp` (MCP server, tasks 024–027)

- route file: `src/app/api/mcp/route.ts`; the tools' logic in `src/lib/mcp/` (`search-events.ts`, `get-event.ts`,
  `list-venues.ts`), which reads PostgreSQL through the same `src/lib/events` code as `GET /api/events`
- an **MCP server** (Model Context Protocol): AI assistants (Claude, ChatGPT…) connect to it and call its tools. Not
  a REST endpoint: every request is a **JSON-RPC 2.0** message, and the answer comes as JSON-RPC too. Built with
  `mcp-handler` 2.x + `@modelcontextprotocol/server` 2.x (SDK v2)
- transport **Streamable HTTP**, **stateless** (MCP 2026-07-28, 2025-era clients served too): no session, no
  `Mcp-Session-Id`, each POST stands alone
- auth: **none** (task 024: public data, read-only tools)
- rate limit: **60 requests / minute per IP** (in memory, `src/lib/rate-limit.ts`; IP from `X-Real-IP`, else the last
  `X-Forwarded-For` entry), then `429` + `Retry-After` (seconds) + `{ "error": "Too many requests, try again later." }`
- never returns past events: only events with a session from today (Belgian time) on
- `GET /api/mcp` answers `405` (stateless: no event stream to open)

### Request headers
- `Content-Type: application/json`
- `Accept: application/json, text/event-stream` (both, required by the spec; without it: `406`)

### Methods (JSON-RPC `method`)

| Method | What |
|---|---|
| `initialize` | handshake of 2025-era clients: protocol version, `serverInfo` (`bel-events`, app version), `instructions` for the model |
| `tools/list` | the 3 tools, with their description and input JSON Schema (made from the zod schemas) |
| `tools/call` | runs one tool: `params: { name, arguments }` |
| `ping` | `{}` |

### Tools

**`search_events`**: upcoming events matching all the given filters, sorted by date.

| Argument | Type | Required | Default | Allowed values |
|---|---|---|---|---|
| `q` | string (≤ 200) | no | – | free-text words, all must be in title / subtitle / description / tags (case and accents ignored) |
| `category` | string | no | – | `concert`, `movie`, `theatre`, `comedy`, `dance`, `exhibition`, `festival`, `workshop`, `other` |
| `venue` | string (≤ 50) | no | – | a venue code from `list_venues` (`ab`; case ignored). Unknown code → `isError` |
| `from` / `to` | string | no | – | `YYYY-MM-DD`, both days included; days before today are ignored |
| `language` | string | no | `en` | `en`, `fr`, `nl`: the texts' language, with fallback per event (en → fr → nl) |
| `limit` | integer | no | `10` | 1–50 |

Result (the `text` of the result's first `content` item, as JSON): `total` = all matches; `events` = at most `limit`;
`dates` = the first 3 sessions not over yet (the scraper's `start`, `"start → end"` when there is an end),
`moreDates` when there are more.
```json
{ "total": 63, "events": [ { "id": "botanique:50058", "title": "Imperial Triumphant + Knoll",
  "subtitle": "The New York avant-garde jazz metal trio…", "category": "concert", "venue": "Botanique",
  "city": "Brussels", "dates": ["2026-12-03T18:30:00+01:00"], "url": "https://botanique.be/en/concert/…" } ] }
```

**`get_event`**: one upcoming event, in detail.

| Argument | Type | Required | Default | Allowed values |
|---|---|---|---|---|
| `id` | string (≤ 200) | yes | – | an id from `search_events`, e.g. `ab:12345`. Unknown or past → `isError` |
| `language` | string | no | `en` | `en`, `fr`, `nl` |

Result: `id`, `title`, `subtitle`, `category`, `description` (cut to 500 characters), `tags`, `language`, `venue`,
`address`, `city`, `sessions` (every session not over yet, the scraper's JSON: status, prices, ticketUrl,
participants…), `details` (category-specific), `url`. Keys without a value are left out.

**`list_venues`**: no arguments. `{ "venues": [{ "code": "ab", "name": "Ancienne Belgique" }, …], "categories": [ … ] }`;
only venues with current events, sorted by name.

### Errors

| Where | When | What the client gets |
|---|---|---|
| tool result, `isError: true` | invalid arguments (zod), unknown venue, unknown / past event id | a sentence the model can act on: `"No venue with the code 'x'. Call list_venues for the valid codes."` |
| tool result, `isError: true` | database down, unexpected error | `"The events service is unavailable, try again later."` (details in the server log) |
| JSON-RPC `error` | unknown method / tool | e.g. `{ "code": -32601, "message": "Method not found" }` |
| HTTP `429` | over the rate limit | see above |

Every tool call is logged: `[mcp] search_events {"q":"jazz",…} ok 12ms`.

### curl

The answer comes as a Server-Sent Event: `event: message` + `data: {json}`.

```bash
# list the tools
curl -s http://localhost:3000/api/mcp \
  -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'

# call search_events
curl -s http://localhost:3000/api/mcp \
  -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"search_events","arguments":{"q":"jazz","limit":3}}}'

# prod
curl -s https://bel-events.supertoaster.be/api/mcp \
  -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Easier: the MCP Inspector (task 024, Part 4):
```bash
npx @modelcontextprotocol/inspector --cli http://localhost:3000/api/mcp --transport http --method tools/list
npx @modelcontextprotocol/inspector --cli http://localhost:3000/api/mcp --transport http \
  --method tools/call --tool-name search_events --tool-arg q=jazz limit=3
```
