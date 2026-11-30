# MCP server specs

What the MCP server must do. The introduction to MCP and the plan are in task 024; the build is tasks 025–027.

## What it is
**MCP** (Model Context Protocol) is an open standard that lets an AI client (Claude Desktop, Claude Code, ChatGPT…)
call **tools** that a server exposes. Each tool has a name, a description (the AI reads it to decide when to use it),
an input schema and a result. With our MCP server, a user can ask their AI assistant *"what concerts are on in
Brussels this weekend?"* and the assistant calls our tools to answer, with our data. Our server runs no AI: the
model is in the user's client.

## Features
- first version: **simple and read-only**
  - `search_events`: search events with the website's filters (free text, category, venue, date range, language)
  - `get_event`: the full details of one event
  - `list_venues`: the venue codes and categories, so the model uses valid values
- **never past events**: only events with a session from the day of the request on (decision in task 024)
- results stay **small** (short fields, a `limit`): an AI's context is limited; descriptions are capped at
  ~500 chars for the MCP (scraper docs)
- later: like / dislike / will attend and "my" events for a logged-in user (`LATER - MCP v2 - authenticated.md`, needs OAuth)

## Tech
- lives in the **same Next.js app** (D1), as a Route Handler at `/api/mcp`
- transport: **Streamable HTTP**, **stateless** (MCP spec 2026-07-28; older 2025 clients are served too)
- packages: `mcp-handler` 2.x, `@modelcontextprotocol/server` 2.x (SDK v2), `zod` 4
- reads **PostgreSQL** (D5) through the same functions in `src/lib` as the REST API and the website: a tool is a thin
  wrapper, no HTTP call to our own API, no duplicated queries
- same abuse protection as the API (D6, `LATER - abuse protection.md`)

## Auth
- v1, read-only tools: **open, no login** (decision in task 024), protected by rate limiting: **60 requests / minute
  per IP**, in memory (`src/lib/rate-limit.ts`, task 027), then `429`
- v2: **OAuth 2.1** login + user tools, later (`LATER - MCP v2 - authenticated.md`)

## Code
| File | What |
|---|---|
| `src/app/api/mcp/route.ts` | the endpoint: registers the tools with `mcp-handler`, rate limit, one log line per call |
| `src/lib/mcp/search-events.ts` · `get-event.ts` · `list-venues.ts` | the tools' logic and zod input schemas, unit tested without HTTP |
| `src/lib/mcp/common.ts` | `language` argument, "never past events" helper, `ToolInputError` (an error the model can fix → `isError: true`) |
| `src/app/api/mcp/route.test.ts` | the protocol: JSON-RPC messages POSTed to the handler |

The endpoint's reference (methods, tools, arguments, results, errors, curl) is in `documentation/api-endpoints.md`.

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

# Status
- introduction and plan · written, decisions taken ✅ · task 024
- `/api/mcp` + `search_events` · done ✅ · task 025
- `get_event` + `list_venues` · done ✅ · task 026
- rate limit 60 / minute per IP on `/api/mcp` · done ✅ · task 027
- developer docs (connect, test, debug) · done ✅ · task 027
- deploy on Coolify, Inspector against prod · to do 🔲 · task 027
- claude.ai answers with prod data · to do 🔲 · task 027
- ChatGPT tried once (nice to have) · to do 🔲 · task 027
- auth v1: open, no login · decided ✅ · task 024
- MCP v2: OAuth 2.1 + user tools (like, dislike, will attend) · later 🔲 · `LATER - MCP v2 - authenticated.md`
