# MCP server documentation

Reference of the MCP server **as it is now**: the code, how to connect an AI client, how to test and debug it, and
the endpoint's methods and tools. What it must do is in `specs/mcp-specs.md`; what MCP is and why it's built this
way is in task 024 (tasks 025–027 for the build).

- prod: `https://bel-events.supertoaster.be/api/mcp` · dev: `http://localhost:3000/api/mcp` (`npm run dev`)
- for users (not developers): the website's **"Connect your AI"** page, `/en/connect-ai`

---

## Code
| File | What |
|---|---|
| `src/app/api/mcp/route.ts` | the endpoint: registers the tools with `mcp-handler`, rate limit, one log line per call |
| `src/lib/mcp/search-events.ts` · `get-event.ts` · `list-venues.ts` | the tools' logic and zod input schemas, unit tested without HTTP |
| `src/lib/mcp/common.ts` | `language` argument, "never past events" helper, `ToolInputError` (an error the model can fix → `isError: true`) |
| `src/app/api/mcp/route.test.ts` | the protocol: JSON-RPC messages POSTed to the handler |

## Connect a client (developers)
Prod URL: `https://bel-events.supertoaster.be/api/mcp` · dev URL: `http://localhost:3000/api/mcp` (`npm run dev`).

| Host | How |
|---|---|
| **Claude Code** | `claude mcp add --transport http bel-events https://bel-events.supertoaster.be/api/mcp` (dev: name it `bel-events-local`, with the dev URL); in Claude Code, `/mcp` shows its status and tools |
| **claude.ai / Claude Desktop** | Settings → Connectors → Add custom connector → the prod URL (claude.ai can't reach `localhost`) |
| **ChatGPT** (paid plans) | Settings → Apps & Connectors → developer mode → create a connector → the prod URL, "No authentication" |
| **stdio-only clients** | `npx -y mcp-remote https://bel-events.supertoaster.be/api/mcp` |
| **one-off, without changing your Claude config** | `claude -p "concerts this week?" --strict-mcp-config --mcp-config '{"mcpServers":{"bel-events-local":{"type":"http","url":"http://localhost:3000/api/mcp"}}}' --allowedTools "mcp__bel-events-local__search_events,mcp__bel-events-local__get_event,mcp__bel-events-local__list_venues"` |

Users get the same steps, without the jargon, on the website's **"Connect your AI"** page (`/en/connect-ai`).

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
