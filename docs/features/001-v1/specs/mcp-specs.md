# MCP server specs

What the MCP server must do. The introduction to MCP and the plan are in task 024; the build is tasks 025–027.

## What it is
**MCP** (Model Context Protocol) is an open standard that lets an AI client (Claude Desktop, Claude Code, ChatGPT…)
call **tools** that a server exposes. Each tool has a name, a description (the AI reads it to decide when to use it),
an input schema and a result. With our MCP server, a user can ask their AI assistant *"what concerts are on in
Brussels this weekend?"* and the assistant calls our tools to answer, with our data. Our server runs no AI: the
model is in the user's client.

## Features
- **searching**: read-only, for everyone
  - `search_events`: search events with the website's filters (free text, category, venue by name or
    code, city, date range, language)
  - `get_event`: the full details of one event
  - `list_venues`: the venues (code, name, city) and categories
- the **instructions name the venues and cities**, from the database (task 030), so the model recognises a question
  about a venue; a city is accepted in English, French, Dutch or German
- **event cards** (task 031, feature 005): in hosts that support MCP Apps (claude.ai, Claude Desktop, ChatGPT…),
  `search_events` shows the site's event cells, 5 and then "Show more", in the host's light or dark theme; a tap shows the
  site's preview (songs, dates and tickets, ‹ ›), as does `get_event`; showing it marks the event as seen with an account; with an account the cells have the mark buttons, without one a line to connect it; other hosts get the JSON text, and the instructions give the model a one-line format
- **never past events**: only events with a session from the day of the request on (decision in task 024)
- results stay **small** (short fields, a `limit`): an AI's context is limited; descriptions are capped at
  ~500 chars for the MCP (scraper docs)
- **personal tools** (feature 005, `docs/features/005-mcp-authentication/`): need the user's bel-events account
  - `list_my_artists`: the liked and the disliked artists
  - `search_events` with `show` (new, seen, interested, liked / disliked artists) and the order "for you", the default with an
    account; `offset` for the next events
  - the user's marks with each event of `search_events` and `get_event`
  - `mark_event`: interested or seen, on or off
  - `react_to_artist`: like, dislike or clear, by name or by event (its main artist, named in the answer)
  - the last two are declared as writing tools, so the AI app can ask to confirm

## Tech
- lives in the **same Next.js app** (D1), as a Route Handler at `/api/mcp`
- transport: **Streamable HTTP**, **stateless** (MCP spec 2026-07-28; older 2025 clients are served too)
- packages: `mcp-handler` 2.x, `@modelcontextprotocol/server` 2.x (SDK v2), `zod` 4; `@modelcontextprotocol/ext-apps` 2.x for the event cards (MCP Apps)
- reads **PostgreSQL** (D5) through the same functions in `src/lib` as the REST API and the website: a tool is a thin
  wrapper, no HTTP call to our own API, no duplicated queries
- same abuse protection as the API (D6, `abuse protection.md`)

## Auth
- searching: **open, no login** (decision in task 024)
- personal tools and personal searches: **OAuth 2.1** (feature 005). Without an account the AI app is asked to connect (`401`); an expired,
  wrong or disconnected token gets a `401` for every tool. The user comes from the checked token, never from an argument
- rate limit: **60 requests / minute**, per user with an account, per IP without, in memory (`src/lib/rate-limit.ts`), then
  `429`

## Documentation
How it is built, how to connect a client, test and debug, and the endpoint's reference:
`docs/mcp-documentation.md`.

# Status
- introduction and plan · written, decisions taken ✅ · task 024
- `/api/mcp` + `search_events` · done ✅ · task 025
- `get_event` + `list_venues` · done ✅ · task 026
- rate limit 60 / minute per IP on `/api/mcp` · done ✅ · task 027
- developer docs (connect, test, debug) · done ✅ · task 027
- deploy on Coolify, Inspector against prod · to do 🔲 · task 027
- claude.ai answers with prod data · to do 🔲 · task 027
- ChatGPT tried once (nice to have) · to do 🔲 · task 027
- venue names and cities in the instructions, venue by name, `city` filter · built ✅, to-dos from the review 🔲 · task 030
- event cards in the chat (MCP Apps) + format hints · built ✅, claude.ai check with prod data 🔲 · task 031
- auth v1: open, no login · decided ✅ · task 024
- tokens checked, login asked when needed, rate limit per user, `list_my_artists` · done ✅ · feature 005 task 3
- user tools (marks, `show`, `sort`, `offset`, `mark_event`, `react_to_artist`) · done ✅ · feature 005 task 4
- the site's event cells in the chat: Show more, mark buttons, EN / FR / NL · done ✅ · feature 005 task 6
- the preview in the chat: songs, dates and tickets, ‹ ›, seen · done ✅ · feature 005 task 7
