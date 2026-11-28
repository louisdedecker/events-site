# MCP server specs

What the MCP server must do. Nothing is built yet; the plan and sample code are in
`documentation/tasks/LATER - MCP server.md`.

## What it is
**MCP** (Model Context Protocol) is an open standard that lets an AI client (Claude Desktop, Claude Code, ChatGPT…)
call **tools** that a server exposes. Each tool has a name, a description (the AI reads it to decide when to use it),
an input schema and a result. With our MCP server, a user can ask their AI assistant *"what concerts are on in
Brussels this weekend?"* and the assistant calls our tools to answer, with our data.

## Features
- the same actions as the user-facing website (see `website-specs.md`):
  - consult events, with the same filters (venue, category, date, free-text search, language)
  - get the full details of one event
  - like / dislike / will attend, and list "my" events (needs a logged-in user)
- results stay **small** (short fields, a `limit`): an AI's context is limited; descriptions are already capped at
  ~500 chars for the MCP (scraper docs)

## Tech
- lives in the **same Next.js app** (D1), as a Route Handler at `/api/mcp`
- transport: **Streamable HTTP** (an HTTP endpoint on the VPS), **stateless**
- packages: `@modelcontextprotocol/sdk`, `mcp-handler`, `zod` (check current versions when we start)
- reads **PostgreSQL** (D5) through the same functions in `src/lib` as the REST API and the website: a tool is a thin
  wrapper, no HTTP call to our own API, no duplicated queries
- same abuse protection as the API (D6, `LATER - abuse protection.md`)

## Auth (to decide)
- read-only tools (search, details): open, or a bearer token `MCP_TOKEN` (separate from `EVENTS_FETCH_TOKEN`)
- user tools (like, will attend, my events): the **same users** as the website (task 00013); for other people's
  clients the MCP spec uses **OAuth**, which is more work

## Done when
- 🔲 an MCP client connects to `https://<domain>/api/mcp` and lists the tools
- 🔲 `search_events` returns the same events as `GET /api/events` for the same filters
- 🔲 user tools refuse a call without a logged-in user
