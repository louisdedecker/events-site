# MCP server documentation

Reference of the MCP server **as it is now**: the code, how to connect an AI client, how to test and debug it, and
the endpoint's methods and tools. What it must do is in `specs/mcp-specs.md`; what MCP is and why it's built this
way is in task 024 (tasks 025–027 for the build).

- prod: `https://bel-events.supertoaster.be/api/mcp` · dev: `http://localhost:3000/api/mcp` (`npm run dev`)
- for users (not developers): the website's **"Connect your AI"** page, `/en/connect-ai`

> # ⚠️ MCP UPDATED? REFRESH THE TOOL LIST IN CLAUDE
> Claude keeps the tool list it got earlier: after a deploy it can still use the **old** tools (no new argument, no
> event cards), while the server is fine. After **every** change to the MCP (tool, argument, description,
> `_meta`, cards page, instructions):
> 1. deploy, and check that the new version is live (`serverInfo.version` of `initialize`, see "curl")
> 2. in Claude, hit **refresh tool list** on the bel-events connector
> 3. test in a **new conversation**

---

## Code
| File | What |
|---|---|
| `src/app/api/mcp/route.ts` | the endpoint: registers the tools and the event cards page with `mcp-handler`, who is asking, rate limit, one log line per call |
| `src/lib/mcp/caller.ts` | `identifyCaller()`: who is this request from? Nobody, a user, or a refused token, see "Accounts" |
| `src/lib/mcp/login-needed.ts` | which calls need an account (`needsAccount()`), the `401` answer, `securitySchemes` |
| `src/lib/mcp/list-my-artists.ts` · `mark-event.ts` · `react-to-artist.ts` | the personal tools, on the same functions as the website (`src/lib/marks/`, `src/lib/your-artists/`) |
| `src/lib/mcp/event-marks.ts` | `marksOf()`: the user's `marks` of one event in the answers of `search_events`, `get_event` and `mark_event` |
| `src/lib/mcp/search-events.ts` · `get-event.ts` · `list-venues.ts` | the tools' logic and zod input schemas, unit tested without HTTP |
| `src/lib/mcp/instructions.ts` · `handler-cache.ts` | the server `instructions` with the venues from the database, and the handler that carries them, see "Instructions" |
| `src/lib/mcp/cities.ts` | city names in other languages ("Anvers" → Antwerp) for the `city` argument |
| `src/lib/mcp/common.ts` | `language` argument, `resolveVenue()` (venue name → code), "never past events" helper, `ToolInputError` (an error the model can fix → `isError: true`), `errorForLog()` (an error without the values of a failed query) |
| `src/lib/mcp/event-songs.ts` | `get_event_songs`: the songs of the preview in the cards, and the origins that may play them (`PLAYER_ORIGINS`) |
| `src/lib/mcp/image-origins.ts` | the image origins of every event, for the cards page's CSP |
| `src/lib/mcp/card-data.ts` | `structuredContent.ui`: what the event cards page needs besides the text for the model |
| `src/lib/mcp/ui/` | the event cards page (browser code, runs in the host's iframe), see "Event cards" |
| `scripts/build-mcp-ui.mjs` → `src/lib/mcp/ui/event-cards.generated.ts` | `npm run mcp:ui`: bundles the page and its CSS into one HTML string (generated, committed, rebuilt by `prebuild`) |
| `src/app/api/mcp/route.test.ts` · `account.test.ts` | the protocol: JSON-RPC messages POSTed to the handler · the same with accounts and tokens |

## Accounts (feature 005)
Searching needs no account. What belongs to a user (a **personal** tool) does: the AI app sends an access token from our
OAuth server (`Authorization: Bearer …`, see [`api-reference.md`](api-reference.md), "OAuth server").

`identifyCaller()` gives one of three answers, before any tool runs:

| Caller | When | What happens |
|---|---|---|
| nobody | no `Authorization` header (the website's login cookie doesn't count) | open tools work; a personal call → `401` |
| a user | the token is good | every tool works; the tools get the user id from the token, never from an argument |
| refused | signature, issuer, audience, scope (`marks`) or expiry is wrong, the user disconnected the app, or the app wasn't used for 30 days | `401` for **every** call, also the open ones: the AI app asks to connect again |

- "still connected?" is read from the database (`oauth_consents`) at each request: an access token is valid for an hour by
  itself, this check stops it at once after a disconnect or when the account is deleted. A token from before a disconnect
  stays refused after connecting again. The profile's list and the Allow page use the same rule (`stillCounts`,
  `src/lib/login/app-permission.ts`)
- the check itself fails (database down): `503`, not `401`, which would ask the user to connect again for nothing
- personal or not is decided on the JSON-RPC message (`needsAccount()`). In a batch, one personal call without a token
  is enough for a `401` on all of it
- `search_events` is open, but personal when it gets a `show` or `sort: "for-you"` (`isPersonalSearch()`)
- the `401`: the header `WWW-Authenticate: Bearer resource_metadata="<site>/.well-known/oauth-protected-resource/api/mcp",
  scope="marks"` (plus `error="invalid_token"` when a token was refused) makes Claude offer "Connect". ChatGPT also wants it
  in the tool's answer, so the body of the `401` is a tool result with `_meta["mcp/www_authenticate"]`, and each tool says in
  `_meta.securitySchemes` if it needs an account

**A new personal tool**: add its name to `PERSONAL_TOOLS` (`login-needed.ts`), register it with
`_meta: { securitySchemes: SECURITY_SCHEMES.accountNeeded }`, and read the user with `userIdOf(ctx)` (`route.ts`).
A tool that changes something also gets `annotations: WRITES` (the AI app may ask to confirm). Something private in its
arguments: pass `run()` only what the log may hold, as `react_to_artist` does.

## Instructions (task 030)
The host shows the model the server's `instructions` once, when it connects. They name **the venues with current
events, by city** (`Venues: Antwerp: AFAS Dome, …; Brussels: …`), so the model knows that "anything at Reflektor?" is
for this server; the description of `search_events` names the cities. They also say what needs an account, and that "I like this
event" means its main artist.
- built from the database (`getVenues()` → `buildInstructions()`): a new venue needs no code change
- `createHandlerCache()` keeps the handler in memory and checks the venues when a request arrives, at most every
  **24 h** (no cron); the handler is rebuilt when they changed. A restart empties the cache
- database down: the old handler, or one without the venue list; the next request tries again
- a client sees new instructions when it reconnects

## Event cards (MCP Apps, task 031, feature 005)
Hosts that support **MCP Apps** (claude.ai, Claude Desktop, ChatGPT, VS Code…) show `search_events` and `get_event` results
as the **site's event cells** under the answer. Other hosts ignore it and read the JSON text.

How it works:
1. `search_events` and `get_event` carry `_meta.ui.resourceUri = "ui://bel-events/event-cards.html"`
   (`registerAppTool` from `@modelcontextprotocol/ext-apps/server`)
2. the host reads that resource once (`resources/read`): one self-contained HTML page (`text/html;profile=mcp-app`)
   with its security rules in `_meta.ui.csp`:
   - `resourceDomains`: the venues' image origins, read from the database (`imageOrigins()`), and Apple's clips and artwork
     (`audio-ssl.itunes.apple.com`, `is1-ssl.mzstatic.com` to `is5-…`)
   - `frameDomains`: Deezer's player (`widget.deezer.com`)
3. on each call, the result holds the data twice: `content[0].text` (short JSON, for the model) and `structuredContent`
   (for the page): the same data plus `ui`, see below. The host loads the page in a sandboxed iframe and sends it the
   result by `postMessage`
4. the page draws the cells with React, in the host's light or dark theme, its background colour and its font, texts in the `language` of the
   search; links open through the host (`app.openLink`)
5. **Show more**, the mark buttons and the songs call our tools **through the host** (`app.callServerTool`), which adds the user's
   token: the page never sees it, and the AI gets no message
6. the server `instructions` tell the model not to repeat every event when the cards are shown, and give a one-line
   format (`**title** · date and time · venue (city) · url`) for hosts without cards

`structuredContent.ui` (type `CardsUi`, `src/lib/mcp/card-data.ts`):

| Key | What |
|---|---|
| `cards` | per event, in the same order: `id`, `image`, `date`, `time`, `moreDates` (after the first), `soldOut`, `price`, `tags`, `artist`, and `dates`: every date still to come (`date`, `time`, `end`, `status`, `prices`, `ticketUrl`; the last two not when sold out or cancelled) |
| `language` | of the texts |
| `account` | `true` with an account: the cards have the seen corner, the heart and the thumbs |
| `connectUrl` | the "Connect your AI" page, for the line "Connect your account…" |
| `search` | the arguments of the search, for "Show more"; not for `get_event` |

The files:

| File (`src/lib/mcp/ui/`) | What |
|---|---|
| `event-cards.page.tsx` | the link with the host: result, theme, background colour, font, tool calls, links |
| `cards-store.ts` | the state, without browser or React (tested in `cards-store.test.ts`) |
| `event-cards.tsx` | the list, made of the shared parts of `src/components/event-cell/` |
| `event-preview.tsx` | one event: cell, songs, "Dates and tickets"; from a list also the number, ✕ and ‹ › |
| `event-cards.css` | the site's `globals.css` plus what differs in a chat |

How it behaves (`cards-store.ts`):
- 5 events, "Show more" adds 5: first those that came with the answer, then 20 at a time from `search_events`
- a saved mark can change the search ("for you" moves events, `show: new` loses the seen ones), so the next load looks again
  from the start and leaves out the events already there: none twice, none skipped
- a tap shows at once, then saves with `mark_event` / `react_to_artist`; one save at a time per button, the last tap wins.
  The other cards of the show (`changed` in the answer) or of the artist (`artistMatchKey`) follow
- failed: the button goes back, with a message under that card; login gone (`401`): the cards become those without an
  account, with the "Connect your account" line
- ▶ Preview or a tap on a card shows the **preview** in place of the list: the cell, the songs, every date with its tickets.
  "Event 2 / 8", ‹ › and a swipe on a phone go through the list; past the events loaded, › loads the next ones. ✕ goes back
  to the list, at the event looked at last (the list gets longer when ‹ › went past its end). A `get_event` answer is the
  same preview, without number, ✕ and ‹ ›
- **seen**: with an account, the page marks the event shown as seen (`mark_event`), once. `get_event` itself doesn't, so an AI
  app without cards changes nothing. Not saved: no message, the user didn't tap anything
- **songs**: asked when an event is shown (`get_event_songs`), once per artist. Nothing plays before a tap. Not found, failed,
  or refused by the AI app's security rules (the browser's `securitypolicyviolation` event): a YouTube link instead, next
  to the YouTube and Spotify icons of the cell
- one preview = 2 calls (seen, songs) of the 60 a minute

Change the page: edit the files above or the shared parts, run `npm run mcp:ui`, commit the regenerated
`event-cards.generated.ts`. Not doing it after a change to `src/components/event-cell/`, a `card` / `marks` text or
`globals.css` leaves the old look in the chat until the next build (`prebuild` runs it too).

Size: **762 KB** (JavaScript 726, CSS 36); before feature 005, without React and Tailwind: 656 KB. The largest parts are
React and the `App` class with the MCP client and zod; zod's error messages in other languages (260 KB) are left out. The
host reads it once, not per call.

Test it without claude.ai: the resource with curl (below), or a small page that plays the host with `AppBridge`
(`@modelcontextprotocol/ext-apps/app-bridge`) around an iframe. Give that iframe another origin and
`sandbox="allow-scripts allow-same-origin"`, as the MCP Apps standard says: without `allow-same-origin` Deezer's player crashes. claude.ai needs a public URL: prod, or a tunnel to dev
(see "Connect to localhost").

## Connect a client (developers)
Prod URL: `https://bel-events.supertoaster.be/api/mcp` · dev URL: `http://localhost:3000/api/mcp` (`npm run dev`).

| Host | How |
|---|---|
| **Claude Code** | `claude mcp add --transport http bel-events https://bel-events.supertoaster.be/api/mcp` (dev: name it `bel-events-local`, with the dev URL); in Claude Code, `/mcp` shows its status and tools |
| **claude.ai / Claude Desktop** | Settings → Connectors → Add custom connector → the prod URL (claude.ai can't reach `localhost`, see "Connect to localhost") |
| **ChatGPT** (paid plans) | Settings → Apps & Connectors → developer mode → create a connector → the prod URL, "OAuth" |
| **stdio-only clients** | `npx -y mcp-remote https://bel-events.supertoaster.be/api/mcp` |
| **one-off, without changing your Claude config** | `claude -p "concerts this week?" --strict-mcp-config --mcp-config '{"mcpServers":{"bel-events-local":{"type":"http","url":"http://localhost:3000/api/mcp"}}}' --allowedTools "mcp__bel-events-local__search_events,mcp__bel-events-local__get_event,mcp__bel-events-local__list_venues"` |

Users get the same steps, without the jargon, on the website's **"Connect your AI"** page (`/en/connect-ai`).

### Connect an account
Nothing to configure: the AI app finds our OAuth server through the `401` (see "Accounts").

| Host | How |
|---|---|
| **claude.ai / Claude Desktop, ChatGPT** | ask something personal ("Show my interested events") → **Connect** → log in with the mail's link → **Allow** |
| **Claude Code** | `/mcp` → bel-events → **Authenticate**: opens the same pages in the browser |
| **MCP Inspector, `mcp-remote`** | no account: they register themselves, which our server refuses (only apps with a public metadata document). The open tools work |

- which apps are connected, and **Disconnect**: the website's profile, "Connected AI apps". Disconnected → the next call gets a
  `401` and the AI app asks to connect again
- the whole flow without an AI app (authorize, Allow, code, tokens): `src/lib/login/oauth.test.ts`
- tried in the real Claude, ChatGPT and Claude Code: 🔲 (feature 005, task 9)

### Connect to localhost
Needs `npm run db:up` and `npm run dev`. Claude Code connects from the Mac, so it reaches `localhost` directly:
```bash
claude mcp add --transport http bel-events-local http://localhost:3000/api/mcp
```
The login works there too (`/mcp` → Authenticate): `BETTER_AUTH_URL` in `.env.local` must be the address you use, port
included.

claude.ai connects from Anthropic's servers: *"Claude connects from Anthropic's servers, so it can't reach a local
address like this one. Enter a public https:// URL."* ChatGPT can't either. Two ways around it (neither tried with this
project yet 🔲):

**A temporary public URL (tunnel), for claude.ai and ChatGPT, login included.** The login needs the site to know its public
address (`BETTER_AUTH_URL`: it is in the tokens, the `.well-known` addresses and the login mail), so the tunnel starts first:
1. the tunnel, in its own terminal:
   ```bash
   brew install cloudflared
   cloudflared tunnel --url http://localhost:3000   # prints https://some-random-words.trycloudflare.com
   ```
2. the site with that address, without `/` at the end. A production build: `npm run dev` refuses its scripts to an address that
   isn't in `allowedDevOrigins`, and the login and Allow pages need them
   ```bash
   npm run build
   BETTER_AUTH_URL=https://some-random-words.trycloudflare.com npm start
   ```
3. check it: the `resource` in this answer must be the tunnel's address
   ```bash
   curl https://some-random-words.trycloudflare.com/.well-known/oauth-protected-resource/api/mcp
   ```
4. add a custom connector in the AI app with the tunnel's address **+ `/api/mcp`**, then ask "Show my interested events" →
   Connect → log in (the mail is in Mailpit, http://localhost:8025) → Allow
- the address changes at each restart of the tunnel: start again from step 2, and make a new connector (a token only works for
  the address it was made for)
- while it runs, the **whole local site is public** (login page and `/api/events/fetch` included): stop both with Ctrl+C
  when done
- the database is the dev one: your marks of prod aren't there

**Claude Desktop, without a public URL.** `mcp-remote` runs on the Mac, so it reaches `localhost`. Settings →
Developer → Edit Config, add this to the existing config, then restart Claude Desktop:
```json
{
  "mcpServers": {
    "bel-events-local": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "http://localhost:3000/api/mcp"]
    }
  }
}
```
Not known yet: whether the event cards show through `mcp-remote` 🔲.

## Test and debug
Bottom up (task 024, Part 4):
1. **unit tests**: `npx vitest run src/lib/mcp src/app/api/mcp` (needs the test database, like `npm test`)
2. **MCP Inspector** (Node ≥ 22.23.4: `nvm use`):
   ```bash
   npx @modelcontextprotocol/inspector --transport http --server-url http://localhost:3000/api/mcp   # web UI
   npx @modelcontextprotocol/inspector --cli http://localhost:3000/api/mcp --transport http --method tools/list --strict
   npx @modelcontextprotocol/inspector --cli http://localhost:3000/api/mcp --transport http \
     --method tools/call --tool-name search_events --tool-arg q=jazz limit=3
   ```
3. **a real host**: Claude Code (above); check which tools it called and with which arguments. Wrong tool or
   arguments while the Inspector works = improve the descriptions in `route.ts` / the zod `.describe()`s
4. **logs**: `[mcp] <tool> <arguments> ok <ms>` in the `npm run dev` terminal (prod: the container's logs in Coolify)

---

## The endpoint: `POST /api/mcp`

- route file: `src/app/api/mcp/route.ts`; the tools' logic in `src/lib/mcp/` (`search-events.ts`, `get-event.ts`,
  `list-venues.ts`), which reads PostgreSQL through the same `src/lib/events` code as `GET /api/events`, and so
  the same cache (task 033: kept in memory until the next import)
- an **MCP server** (Model Context Protocol): AI assistants (Claude, ChatGPT…) connect to it and call its tools. Not
  a REST endpoint: every request is a **JSON-RPC 2.0** message, and the answer comes as JSON-RPC too. Built with
  `mcp-handler` 2.x + `@modelcontextprotocol/server` 2.x (SDK v2)
- transport **Streamable HTTP**, **stateless** (MCP 2026-07-28, 2025-era clients served too): no session, no
  `Mcp-Session-Id`, each POST stands alone
- auth: **none** for the public tools; an **OAuth access token** for the personal ones, see "Accounts"
- rate limit: **60 requests / minute**, per user with an account, per IP without or with a refused token (in memory, `src/lib/rate-limit.ts`; IP from `X-Real-IP`, else the last
  `X-Forwarded-For` entry), then `429` + `Retry-After` (seconds) + `{ "error": "Too many requests, try again later." }`
- never returns past events: only events with a session from today (Belgian time) on
- `GET /api/mcp` answers `405` (stateless: no event stream to open)

### Request headers
- `Content-Type: application/json`
- `Accept: application/json, text/event-stream` (both, required by the spec; without it: `406`)
- `Authorization: Bearer <access token>`: optional, only for a connected account

### Methods (JSON-RPC `method`)

| Method | What |
|---|---|
| `initialize` | handshake of 2025-era clients: protocol version, `serverInfo` (`bel-events`, app version), `instructions` for the model |
| `tools/list` | the 7 tools, with their description and input JSON Schema (made from the zod schemas) |
| `tools/call` | runs one tool: `params: { name, arguments }` |
| `resources/list` | the event cards page `ui://bel-events/event-cards.html` (MCP Apps) |
| `resources/read` | that page: `params: { uri }` → `{ contents: [{ uri, mimeType: "text/html;profile=mcp-app", text, _meta.ui.csp }] }` |
| `ping` | `{}` |

### Tools

**`search_events`**: upcoming events matching all the given filters, by date; with an account in the user's order and with their marks.

| Argument | Type | Required | Default | Allowed values |
|---|---|---|---|---|
| `q` | string (≤ 200) | no | – | free-text words, all must be in title / subtitle / description / tags (case and accents ignored) |
| `category` | string | no | – | `concert`, `movie`, `theatre`, `comedy`, `dance`, `exhibition`, `festival`, `workshop`, `other` |
| `venue` | string (≤ 50) | no | – | a venue's name or code (`Ancienne Belgique`, `ab`, `the AB`; whole words, case and accents ignored). Unknown, or several venues match → `isError` |
| `city` | string (≤ 50) | no | – | a city, also by its French / Dutch / German name (`Antwerp`, `Antwerpen`, `Anvers`) |
| `from` / `to` | string | no | – | `YYYY-MM-DD`, both days included; days before today are ignored |
| `language` | string | no | `en` | `en`, `fr`, `nl`: the texts' language, with fallback per event (en → fr → nl) |
| `show` | string | no | all events | `new` (not seen yet), `seen`, `interested`, `liked`, `disliked` (an artist of the event is on that list). Needs an account: without → `401` |
| `sort` | string | no | `for-you` with an account, `date` without | `for-you` (liked artists and interested first, disliked artists last, by date inside each group; needs an account), `date` |
| `limit` | integer | no | `10` | 1–50 |
| `offset` | integer | no | `0` | ≥ 0: how many events to skip, for the next ones. Past the last one: `events` is empty, `total` stays |

Result (the `text` of the result's first `content` item, as JSON, and the same object plus `ui` in `structuredContent` for the
event cards): `total` = all matches; `events` = at most `limit`; `dates` = the first 3 sessions not over yet (the
scraper's `start`, `"start → end"` when there is an end), `moreDates` when there are more; `thumbnail` = the card's
image (the small version, else the big one); `hint` only when the city has no venues and nothing is found
(`"No venues in Ghent yet. Cities: Antwerp, Brussels, Liège."`).
```json
{ "total": 63, "events": [ { "id": "botanique:50058", "title": "Imperial Triumphant + Knoll",
  "subtitle": "The New York avant-garde jazz metal trio…", "category": "concert", "venue": "Botanique",
  "city": "Brussels", "dates": ["2026-12-03T18:30:00+01:00"], "thumbnail": "https://botanique.be/sites/…jpeg",
  "url": "https://botanique.be/en/concert/…" } ] }
```

With an account each event also has the user's `marks`; `artist` is the main artist (the one with thumbs on the site's
card), left out when the event has none; `reaction`: `"like"`, `"dislike"` or `null`:
```json
"marks": { "interested": true, "seen": false, "artist": { "name": "Lorde", "reaction": "like" } }
```

**`get_event`**: one upcoming event, in detail.

| Argument | Type | Required | Default | Allowed values |
|---|---|---|---|---|
| `id` | string (≤ 200) | yes | – | an id from `search_events`, e.g. `ab:12345`. Unknown or past → `isError` |
| `language` | string | no | `en` | `en`, `fr`, `nl` |

Result: `id`, `title`, `subtitle`, `category`, `description` (cut to 500 characters), `tags`, `language`, `venue`,
`address`, `city`, `sessions` (every session not over yet, the scraper's JSON: status, prices, ticketUrl,
participants…), `details` (category-specific), `image` (the big version, else the small one), `url`. Keys without a
value are left out. With an account also `marks`, as above; asking for an event doesn't mark it as seen. Also in `structuredContent`, plus `ui`, for the event card.

**`list_venues`**: no arguments. `{ "venues": [{ "code": "ab", "name": "Ancienne Belgique", "city": "Brussels" }, …], "categories": [ … ] }`;
only venues with current events, sorted by name. No `structuredContent`, no card.

**`list_my_artists`** (needs an account): no arguments. `{ "liked": ["Étienne de Crécy", "Zaz"], "disliked": ["Lorde"] }`: the
user's two lists, as typed, A to Z. No card.

**`mark_event`** (needs an account, writing tool): the heart and the seen corner of the site's card.

| Argument | Type | Required | Default | Allowed values |
|---|---|---|---|---|
| `id` | string (≤ 200) | yes | – | an id from `search_events`. Unknown or past → `isError` |
| `mark` | string | yes | – | `interested` (this date), `seen` (every date of the show) |
| `on` | boolean | no | `true` | `false` takes the mark off |
| `language` | string | no | `en` | `en`, `fr`, `nl` |

Called by the model and by the buttons on the event cards, like `react_to_artist`; both also answer in `structuredContent`.

Result: the event's marks after the change, and the ids of every event changed (with `seen`, the other dates of the show too):
```json
{ "id": "ab:lorde", "title": "Lorde", "changed": ["ab:lorde"],
  "marks": { "interested": true, "seen": false, "artist": { "name": "Lorde", "reaction": null } } }
```

**`react_to_artist`** (needs an account, writing tool): the thumbs of the site's card.

| Argument | Type | Required | Default | Allowed values |
|---|---|---|---|---|
| `reaction` | string | yes | – | `like`, `dislike`, `clear` (off both lists) |
| `artist` | string (≤ 200) | this or `eventId` | – | the artist's name |
| `eventId` | string (≤ 200) | this or `artist` | – | an event: its main artist gets the reaction. Unknown, past or without an artist → `isError` |
| `language` | string | no | `en` | the language the event was shown in: without a list of artists, a concert's title is its artist |

Result: `{ "artist": "Lorde", "reaction": "like" }`, `reaction: null` after `clear`. More than 2000 artists (both lists
together) → `isError`, nothing changed, with `_meta["bel-events/reason"] = "tooManyArtists"` for the cards.

**`get_event_songs`** (no account needed): for the event cards page. `_meta.ui.visibility: ["app"]` hides it from the model in
AI apps that support MCP Apps; others list it.

| Argument | Type | Required | Default | Allowed values |
|---|---|---|---|---|
| `id` | string (≤ 200) | yes | – | an id from `search_events`. Unknown or past → `isError` |
| `language` | string | no | `en` | the language the event was shown in: without artists, the title is looked up |

Result, also in `structuredContent`: `{ "audio": … }`, the same object as [`GET /api/artist-audio`](api-reference.md)
(`source`: `deezer`, `itunes` or `youtube`). It takes an event and not a name, so our server only asks Deezer and iTunes about
our own upcoming events (answers kept a week); at most **30 calls a minute** per user or IP, also within a batch, then `isError`.

### Errors

| Where | When | What the client gets |
|---|---|---|
| tool result, `isError: true` | invalid arguments (zod), unknown venue, unknown / past event id, event without an artist, more than 2000 artists | a sentence the model can act on: `"No venue 'x'. Venues: AFAS Dome, Ancienne Belgique, …."` |
| tool result, `isError: true` | database down, unexpected error | `"The events service is unavailable, try again later."` (details in the server log) |
| JSON-RPC `error` | unknown method / tool | e.g. `{ "code": -32601, "message": "Method not found" }` |
| HTTP `401` + `WWW-Authenticate` | a personal call without a token, or a refused token | a tool result (`isError: true`) that says to connect the account; for another method a JSON-RPC `error` `-32000` |
| HTTP `429` | over the rate limit | see above |
| HTTP `503` | the token couldn't be checked (database down) | `{ "error": "The events service is unavailable, try again later." }` |

Every tool call is logged: `[mcp] search_events {"q":"jazz",…} ok 12ms`. Never a token, the user's id or the artist
of a reaction: `[mcp] react_to_artist {"reaction":"like","by":"event"} ok 9ms`; of a failed query only the SQL, without its values.

### curl

The answer comes as a Server-Sent Event: `event: message` + `data: {json}`.

```bash
# the version that is live (serverInfo.version)
curl -s https://bel-events.supertoaster.be/api/mcp \
  -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"1"}}}' \
  | sed -n 's/^data: //p' | jq '.result.serverInfo'

# list the tools
curl -s http://localhost:3000/api/mcp \
  -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'

# call search_events
curl -s http://localhost:3000/api/mcp \
  -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"search_events","arguments":{"q":"jazz","limit":3}}}'

# a personal tool without a token: 401, with the WWW-Authenticate header (-i shows the headers)
curl -si http://localhost:3000/api/mcp \
  -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"list_my_artists","arguments":{}}}'
# with a token from the OAuth flow: add -H "Authorization: Bearer $TOKEN"

# mark an event, then find it back
curl -s http://localhost:3000/api/mcp -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"mark_event","arguments":{"id":"ab:12345","mark":"interested"}}}'
curl -s http://localhost:3000/api/mcp -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":6,"method":"tools/call","params":{"name":"search_events","arguments":{"show":"interested"}}}'

# read the event cards page (MCP Apps): its CSP image origins
curl -s http://localhost:3000/api/mcp \
  -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":3,"method":"resources/read","params":{"uri":"ui://bel-events/event-cards.html"}}' \
  | sed -n 's/^data: //p' | jq '.result.contents[0]._meta'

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
