# 027 · MCP: deploy and connect a client

> Part of the MCP plan, task 024. Needs tasks 025 and 026.

## High-level overview
1. deploy: nothing special, `/api/mcp` is a route of the same Next.js app, so pushing `main` deploys it on Coolify
   (task 008). Check that Traefik doesn't buffer or cut the response (MCP answers are short JSON, it should be fine)
2. protection: depends on the decision "who can call it?" (task 024)
3. connect a real AI host to `https://bel-events.supertoaster.be/api/mcp` and ask questions
4. docs: how to connect, in `mcp-specs.md` (and later on the website?)

## Connecting clients

| Host | How |
|---|---|
| **Claude Code** | `claude mcp add --transport http bel-events https://bel-events.supertoaster.be/api/mcp` |
| **claude.ai / Claude Desktop** | Settings → Connectors → Add custom connector → the URL |
| **clients that only speak stdio** | through the `mcp-remote` bridge: `npx -y mcp-remote https://…/api/mcp` |

Note: claude.ai's custom connectors expect either **no auth** or **OAuth**; a static `Authorization: Bearer` token
is easy in Claude Code but not in claude.ai. That's why the auth decision in task 024 matters.

## Protection
- with no auth: the in-app rate limiter and the Traefik limit from `LATER - abuse protection.md` should cover
  `/api/mcp` too; results are capped by `limit` (max 50)
- with a token: check `Authorization: Bearer $MCP_TOKEN` like `POST /api/events/fetch` does (`src/lib/auth.ts`);
  `mcp-handler`'s `withMcpAuth` does it and answers a correct `401`

## Done when
- 🔲 `/api/mcp` answers in prod (MCP Inspector against the prod URL)
- 🔲 protection in place, as decided in task 024
- 🔲 claude.ai (or the chosen host) answers a question with prod data
- 🔲 how to connect documented in `mcp-specs.md`; `api-endpoints.md` updated
