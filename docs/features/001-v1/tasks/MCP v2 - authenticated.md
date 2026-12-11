# LATER: MCP v2 · authenticated (OAuth 2.1 + user tools)

> **Status: later.** MCP v1 (tasks 024–027) is **open, no login** and read-only (decision in task 024). v2 adds
> **OAuth 2.1** login, so the AI can act for a logged-in bel-events user.

## What
- **OAuth 2.1** on `/api/mcp`: the user connects their AI app (claude.ai, ChatGPT…) to bel-events, logs in with the
  magic link from task 013 and approves the AI client
- **user tools**: `like_event`, `dislike_event`, `mark_interested`, `my_events`: the same actions as the website
  (task 013), through the same functions in `src/lib`
  - `annotations: { readOnlyHint: false }`: the host asks the user before calling them
- the read-only tools of v1 (`search_events`, `get_event`, `list_venues`) **stay open** without login; only the user
  tools need a token

## How (first notes)
For remote MCP servers the spec uses **OAuth 2.1**:
- our app becomes (or uses) an **authorization server**: login page, consent screen, issues access tokens
- `/api/mcp` is the **resource server**: it checks the access token on every user-tool call (`withMcpAuth` in
  `mcp-handler`) and serves the **Protected Resource Metadata** document (RFC 9728, `protectedResourceHandler`), so
  clients find where to log in
- clients identify themselves with a **Client ID Metadata Document** (a URL, spec 2026-07-28) instead of Dynamic
  Client Registration
- check first whether **Better Auth** (task 013) has an MCP / OAuth provider plugin: it would do most of this
- test it with the MCP Inspector's OAuth flow (task 024, Part 4) before connecting claude.ai

## Open questions (to ask when this task gets planned)
- one server with open + protected tools, or a second endpoint for the authenticated tools?
- token lifetime, refresh tokens, how a user revokes an AI client (a list on the Profile page?)
