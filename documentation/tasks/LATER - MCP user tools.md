# LATER: MCP user tools (like, dislike, will attend)

> **Status: later.** The first MCP server (tasks 024–027) is read-only. This adds the tools that act for a
> logged-in user.

## What
- `like_event`, `dislike_event`, `attend_event`, `my_events`: the same actions as the website (task 013), through the
  same functions in `src/lib`
- `annotations: { readOnlyHint: false }`: the host asks the user before calling them

## Why later
These tools must know **who** the user is. For remote MCP servers the spec uses **OAuth 2.1**:
- our app becomes (or uses) an **authorization server**: the user logs in with the magic link from task 013 and
  approves the AI client
- `/api/mcp` checks the access token on every call (`withMcpAuth` in `mcp-handler`) and serves the Protected Resource
  Metadata document (`protectedResourceHandler`)
- clients identify themselves with a Client ID Metadata Document (spec 2026-07-28)

Check first whether Better Auth (task 013) has an MCP / OAuth provider plugin: it would do most of this.
