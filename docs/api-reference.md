# API endpoints

Reference of every API endpoint, describing them **as they are now**. Every endpoint lives under `/api`
(decision D2: `/events` is the website page). Each one is a Next.js Route Handler in `src/app/api/.../route.ts`.

Base URL in the examples: dev = `http://localhost:3000` (`npm run dev`). In prod, replace it with the Coolify domain.

| Method | Path                | Auth         | Purpose                                         |
|--------|---------------------|--------------|-------------------------------------------------|
| GET    | `/api/health`       | none         | is the app up, and can it reach the database?   |
| GET    | `/api/events`       | Bearer token | the current events, as a bare array of `Event`  |
| POST   | `/api/events/fetch` | Bearer token | import the scraped json files into PostgreSQL   |
| *      | `/api/auth/*`       | session cookie | login (Better Auth): send login mail, verify, session, log out |
| GET    | `/.well-known/oauth-…` | none       | how an AI app connects to a user's account: where our OAuth server is (feature 005) |
| *      | `/api/auth/oauth2/*` | depends    | our OAuth server: authorize, allow, token (feature 005) |
| POST   | `/api/mcp`          | none, or an OAuth access token for what belongs to a user (rate limited) | the MCP server: tools `search_events`, `get_event`, `list_venues`, `list_my_artists`, `mark_event`, `react_to_artist` for AI assistants, `get_event_songs` for the event cards |
| GET    | `/api/artist-audio` | none (rate limited) | where to listen to an artist's top tracks: Deezer widget, iTunes clips or YouTube link |

Errors are JSON `{ "error": "<short message>" }`. The details go to the server log only, never to the caller.

## Who uses the API

The website's own pages don't go through the API: they read PostgreSQL directly through the functions in `src/lib`.
The API is for the programs that can't: anything outside this Next.js app, or running in the visitor's browser.

| Endpoint | Called by | Why over HTTP |
|---|---|---|
| `POST /api/events/fetch` | n8n, at the end of each scrape | n8n is a separate program: "new JSON files are ready, import them" |
| `POST /api/mcp` | AI assistants (Claude, ChatGPT…) | lets someone ask an assistant about the events (the bel-events connector) |
| `/api/auth/*` | the visitor's browser (login form, link in the mail) | the login runs in the browser |
| `/.well-known/oauth-…`, `/api/auth/oauth2/*` | AI assistants, and the browser of the user who connects one | the standard way (OAuth 2.1) to let an app act for a user |
| `GET /api/artist-audio` | the visitor's browser (▶ Preview button) | the audio is asked for on click, not at page load |
| `GET /api/health` | Coolify | checks the app is up and reaches the database |
| `GET /api/events` | nobody yet: meant for the future mobile app; today only `curl` tests (needs `EVENTS_API_TOKEN`) | a phone app can't read PostgreSQL directly |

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
- **cached** (task 033): the list of one language (and venue) is kept in the server's memory, shared with the
  `/events` page and the MCP tools; the import (`POST /api/events/fetch`) clears it, and without an import it is
  refreshed after 1 hour (never older than 1 day). The filters (`category`, `q`, `when`, `from` / `to`) run on each
  request, after the cache
- same JSON shape as the n8n endpoint `GET /webhook/scraper/events`: a **bare array** of `Event`
  (type in `src/types/events-entities.ts`)
- sorted by first day, then first start time, then `id`
- auth: `Authorization: Bearer <EVENTS_API_TOKEN>` (env variable, see `.env.example`; compared in constant time).
  Its own token, not `EVENTS_FETCH_TOKEN`: whoever may read the events must not be able to start an import

### Query parameters

| Name        | Type   | Required | Default    | Allowed values / behaviour                                                                                       |
|-------------|--------|----------|------------|------------------------------------------------------------------------------------------------------------------|
| `venue`     | string | no       | all venues | venue code, e.g. `ab`, `botanique`. Lowercased, characters other than `[a-z0-9-]` removed. Unknown code → `[]` |
| `language`  | string | no       | `en`       | 2-letter code (`en`, `fr`, `nl`). Anything else → `en`. Alias: `languages` (like the n8n endpoint)              |
| `category`  | string | no       | all        | `concert`, `movie`, `theatre`, `comedy`, `dance`, `exhibition`, `festival`, `workshop`, `other` (case-insensitive). Unknown value → ignored (all categories) |
| `q`         | string | no       | no search  | free text, trimmed, max 100 characters. **Every** word must appear (any order) in title, subtitle, description, artists (participants), venue, city or tags of the returned translation. Ignores case and accents (`theatre` finds `Théâtre`) |
| `when`      | string | no       | all time   | `today` = today only (task 023), `week` = today → Sunday, `month` = today → last day of the month (today in Belgium, `Europe/Brussels`). An event matches when one of its sessions falls in that period; a session with an `end` (exhibition) matches while it runs. Anything else → ignored (all time). Task 021 |
| `from`      | date   | no       | no limit   | first day, `YYYY-MM-DD` (e.g. `2026-12-01`), included. An event matches when one of its sessions is on or after that day (a running exhibition matches too). Not a real day (`2026-02-30`) or another format → ignored. With `from` and/or `to`, `when` is ignored |
| `to`        | date   | no       | no limit   | last day, `YYYY-MM-DD`, included. Same rules as `from`. `from` after `to` → `[]` |

Language fallback, **per event**: the requested language first, then `en` → `fr` → `nl`. Example: `language=fr` uses
the French text when the event has one, otherwise English, otherwise Dutch. Only title, subtitle, description, url
and tags are translated.

### Response

| Status | When                     | Body                                  | Headers                          |
|--------|--------------------------|---------------------------------------|----------------------------------|
| `200`  | OK (also when no event)  | `Event[]` (can be `[]`)               | `Cache-Control: private, max-age=300` (5 minutes, the caller only: no shared proxy) |
| `401`  | no token, or a wrong one | `{ "error": "Unauthorized" }`         |                                  |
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
# token from .env.local (dev)
TOKEN=$(grep '^EVENTS_API_TOKEN=' .env.local | cut -d= -f2)
AUTH="Authorization: Bearer $TOKEN"

# all venues, English
curl -H "$AUTH" http://localhost:3000/api/events

# one venue, French (with fallback to en → nl per event)
curl -H "$AUTH" "http://localhost:3000/api/events?venue=ab&language=fr"

# only concerts with "jazz" in the text
curl -H "$AUTH" "http://localhost:3000/api/events?category=concert&q=jazz"

# concerts this week
curl -H "$AUTH" "http://localhost:3000/api/events?category=concert&when=week"

# everything on today
curl -H "$AUTH" "http://localhost:3000/api/events?when=today"

# everything between 1 and 31 December 2026 (both included)
curl -H "$AUTH" "http://localhost:3000/api/events?from=2026-12-01&to=2026-12-31"

# from Christmas on, no end date
curl -H "$AUTH" "http://localhost:3000/api/events?from=2026-12-25"

# pretty-print and count (needs jq)
curl -s -H "$AUTH" "http://localhost:3000/api/events?venue=botanique" | jq length

# without the token → 401
curl -i http://localhost:3000/api/events
```

---

## `POST /api/events/fetch`

- route file: `src/app/api/events/fetch/route.ts` (logic in `src/lib/import/import-events.ts`, task 005)
- reads every `scraped-events-<language>-<venue>.json` in `EVENTS_DATA_DIR` and upserts them into PostgreSQL, in one
  transaction. The **only** code that reads the json files. Called by n8n at the end of the scrape loop.
- a command, not "store this resource", hence `POST` (decision D3)
- only one import at a time (PostgreSQL advisory lock): a second call during an import gets `409`
- after a successful import, **clears the events cache** (task 033: `revalidateTag("events", { expire: 0 })`): the
  next visit of `/events`, `GET /api/events` or an MCP call reads PostgreSQL and sees the new events and the new
  footer date. A failed import (`409`, `500`) leaves the cache as it was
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

## OAuth server (feature 005)

Lets an AI app (Claude, Claude Code, ChatGPT…) get a token for `/api/mcp` in the name of a user. **Better Auth** does the
work (plugins `mcp`, `cimd` and `jwt` in `src/lib/login/auth.ts`); the names of the scopes are in `src/lib/login/oauth.ts`.

1. the AI app reads the two `.well-known` addresses
2. it opens `authorize` in the user's browser → `/login` when logged out → `/connect-ai/allow`
3. Allow → back to the AI app with a one-time code, which it exchanges at `token`

- **which apps**: the ones whose `client_id` is the https address of a public document that describes them; we download it
  (never from a private address). No registration: `register` and `create-client` refuse everybody
- **scopes**: `marks` (the user's marks and artists), `offline_access` (a refresh token). Nothing gives the e-mail address
- **tokens**: access token signed (JWT), 1 hour, only for `<BETTER_AUTH_URL>/api/mcp`; refresh token 30 days, replaced at
  each use, stored as a hash. Logging out of the website changes nothing for them
- `BETTER_AUTH_URL` must be `https://…` or `http://localhost…`: with another `http://` address Better Auth doesn't start

### `GET /.well-known/oauth-protected-resource/api/mcp`

Also without `/api/mcp` at the end. Route files: `src/app/.well-known/oauth-protected-resource/…/route.ts`. Says which
OAuth server gives the tokens for `/api/mcp`. No parameters, `200`:

```json
{ "resource": "http://localhost:3000/api/mcp",
  "authorization_servers": ["http://localhost:3000/api/auth"],
  "bearer_methods_supported": ["header"], "scopes_supported": ["marks"], … }
```

### `GET /.well-known/oauth-authorization-server/api/auth`

Route file: `src/app/.well-known/oauth-authorization-server/api/auth/route.ts`. Says how the OAuth server works. No
parameters, `200`:

```json
{ "issuer": "http://localhost:3000/api/auth",
  "authorization_endpoint": "http://localhost:3000/api/auth/oauth2/authorize",
  "token_endpoint": "http://localhost:3000/api/auth/oauth2/token",
  "scopes_supported": ["marks", "offline_access"],
  "code_challenge_methods_supported": ["S256"],
  "client_id_metadata_document_supported": true,
  "authorization_response_iss_parameter_supported": true, … }
```

```bash
curl -s http://localhost:3000/.well-known/oauth-protected-resource/api/mcp
curl -s http://localhost:3000/.well-known/oauth-authorization-server/api/auth
```

### `GET /api/auth/oauth2/authorize`

Opened in the user's browser by the AI app. Auth: the website's login (session cookie).

| Query parameter | Required | Notes |
|---|---|---|
| `client_id` | yes | address of the app's metadata document |
| `redirect_uri` | yes | one of the addresses in that document (any port for `localhost` / `127.0.0.1`) |
| `response_type` | yes | `code` |
| `code_challenge`, `code_challenge_method` | yes | PKCE, `S256` only |
| `scope` | no, default both | `marks offline_access` |
| `state` | no | sent back as it is |
| `resource` | no | `<site>/api/mcp`; without it the token isn't valid for the MCP |

`302` to `/login?…` (logged out), `/connect-ai/allow?…` (not allowed yet, or the app wasn't used for 30 days) or the
`redirect_uri` with `code`, `state` and `iss` (or `error`). The whole request travels in the address, signed (`sig`), valid 10 minutes.
After the login mail (valid 15 minutes) the browser comes back here, not to the Allow page: the request is signed again.

### `POST /api/auth/oauth2/public-client-prelogin`

The public details of the app of a signed request, also when logged out. Our pages call it on the server
(`src/lib/login/connect-request.ts`). Auth: none, but the request must be signed by us. JSON body: `client_id`,
`oauth_query` (the page's query string). `200` `{ "client_id", "client_name", "client_uri", … }`; `400` / `401` when the
request was changed or has expired.

### `POST /api/auth/oauth2/consent`

The answer of the Allow page. Auth: session cookie. JSON body: `accept` (boolean, required), `oauth_query` (string: the
page's query string, required). `200` `{ "redirect": true, "url": "<where to send the browser>" }`; `400` when the request
was changed or has expired.

### `POST /api/auth/oauth2/token`

Called by the AI app, form-encoded. Auth: none for an app that declares `none`, otherwise its signed proof. 300 requests
a minute per IP (prod only).

| Body field | For | Notes |
|---|---|---|
| `grant_type` | both | `authorization_code` or `refresh_token` |
| `client_id`, `resource` | both | as in `authorize` |
| `code`, `code_verifier`, `redirect_uri` | `authorization_code` | a code works once |
| `refresh_token` | `refresh_token` | the same one again within 30 seconds gives the same answer, later it ends the connection |

| Status | When | Body |
|---|---|---|
| `200` | ok | `{ "access_token", "token_type": "Bearer", "expires_in": 3600, "refresh_token", "scope" }` |
| `400` / `401` | code or token wrong, used or expired | `{ "error": "invalid_grant", "error_description": "…" }` |

```bash
curl -i -X POST http://localhost:3000/api/auth/oauth2/token \
  -d grant_type=refresh_token -d refresh_token=… \
  -d client_id=https://claude.ai/oauth/mcp-oauth-client-metadata -d resource=http://localhost:3000/api/mcp
```

`GET /api/auth/jwks` gives the public keys that check an access token.

---

## `GET /api/artist-audio`

- route file: `src/app/api/artist-audio/route.ts` (task 035; logic in `src/lib/previews/artist-audio.ts`, upstream
  calls cached in `src/lib/previews/cached-json.ts`)
- tells where to listen to an artist's top tracks, with a fallback chain (all server-side):
  1. **Deezer** (no key): the artist id → Deezer's embedded player (`widgetUrl`). Deezer's audio plays only inside
     that widget (Deezer's terms), never in our own player
  2. **iTunes Search API** (no key, store `BE`): up to 10 songs with a 30 s clip each (`songs`), when Deezer has no
     matching artist or fails (quota, network)
  3. **YouTube**: only a search link, when nobody matches
- the artist must match **exactly** after normalising (case, accents, look-alike letters like Я / ø, a leading
  "The", punctuation): "Korn" finds Deezer's "KoЯn", never "Korn Tribute Band"
- **cached**: each upstream answer is kept in the server's memory (`"use cache"`): name → artist 1 week, an artist's
  iTunes songs 1 day. A failed call is not cached. The answer itself may be reused by browsers for 1 day
  (`Cache-Control: public, max-age=86400, stale-while-revalidate=604800`)
- no audio file goes through our server: the browser streams the clips from Apple / plays them in Deezer's widget
- auth: none; rate limited to **30 requests / minute per IP** (the upstream quotas: Deezer ~50 / 5 s, iTunes ~20 / min)
- used by the ▶ Preview button of the event card (`src/components/artist-preview.tsx`), later by the mobile app

### Query parameters

| Name   | Type   | Required | Default | Allowed values / behaviour                     |
|--------|--------|----------|---------|------------------------------------------------|
| `name` | string | yes      | –       | the artist's name, 1 to 200 characters (trimmed) |

### Response

- `200`: one of three shapes, told apart by `source`; every shape has `youtubeSearchUrl`
  ```ts
  type ArtistAudio =
    | { source: "deezer"; artist: string; deezerArtistId: number; widgetUrl: string; youtubeSearchUrl: string }
    | { source: "itunes"; artist: string; songs: Song[]; appleMusicArtistUrl?: string; youtubeSearchUrl: string }
    | { source: "youtube"; artist: string; youtubeSearchUrl: string };
  type Song = { title: string; album: string; previewUrl: string; appleMusicUrl: string; artwork: string };
  ```
  `artist` is the name as the source writes it (`"KoЯn"`); for `youtube` it is the name asked for.
  ```json
  {
    "source": "deezer",
    "artist": "KoЯn",
    "deezerArtistId": 1327,
    "widgetUrl": "https://widget.deezer.com/widget/dark/artist/1327/top_tracks",
    "youtubeSearchUrl": "https://www.youtube.com/results?search_query=Korn%20official"
  }
  ```
- `400` `{ "error": "name required (1 to 200 characters)" }`: no `name`, only spaces, or too long
- `429` `{ "error": "Too many requests" }` + `Retry-After` (seconds)

### curl

```bash
curl "http://localhost:3000/api/artist-audio?name=Korn"
curl "http://localhost:3000/api/artist-audio?name=zzqxqzz"   # → source "youtube"
```

---

## `POST /api/mcp` (MCP server, tasks 024–027)

- route file: `src/app/api/mcp/route.ts`
- the MCP server for AI assistants: JSON-RPC 2.0 over Streamable HTTP, stateless, 60 requests / minute (per user with an
  account, per IP without). Auth: none, or an access token of the OAuth server above for what belongs to a user
- full reference (methods, tools, arguments, results, errors, curl) and how to connect / test / debug:
  **`docs/mcp-documentation.md`**
