# LATER: MCP server (in the same Next.js app)

> **Status: later.** Not planned yet. Start it once `GET /api/events` (task 00006) works, because the MCP
> tools reuse its query code. Check the current versions of the packages below before starting: the MCP ecosystem
> changes quickly, and the sample code here shows the idea, not the exact final API.

## High-level overview

An **MCP server** (Model Context Protocol) lets an AI client (Claude Desktop, Claude Code…) call **tools** you
define, for example "search events in Brussels this weekend". It lives in the same Next.js app, as one more Route
Handler, and calls the same functions as the REST API and the website:

```
src/app/api/
├─ events/route.ts          GET  /api/events        (REST, task 00006)
├─ events/fetch/route.ts    POST /api/events/fetch  (import, task 00005)
└─ mcp/route.ts             MCP endpoint            (this task)
        │
        └─ calls getEvents() from src/lib/events/  ← same code as the REST API and the website
```

Why the same project:

- **Shared code**: a tool is a thin wrapper around `getEvents()`. No HTTP call to our own API, no duplicated queries.
  This is the reason `GET` reads PostgreSQL and not the files.
- **One deployment**: same Coolify app, domain, HTTPS, env variables and database connection.
- **Same protection**: the rate limiting from `LATER - abuse protection.md` covers this endpoint too.

A separate project would only make sense for a **local stdio** server (a process started by Claude Desktop on your
Mac) or a server published and versioned on its own.

---

## Concepts

| Term | Meaning |
|---|---|
| **tool** | a function the AI can call: a name, a description (the AI reads it to decide when to use it), an input schema, a result |
| **transport** | how client and server talk. **stdio** = local process; **Streamable HTTP** = an HTTP endpoint, what we need on the VPS |
| **stateless** | the server keeps no session between requests. Simpler, works in one container with nothing extra |

The input schema is written with **Zod** (a TypeScript validation library). The SDK turns it into the JSON Schema the
client sees, and validates the arguments before your code runs.

---

## Implementation sketch

Packages: the official SDK `@modelcontextprotocol/sdk`, plus Vercel's `mcp-handler`, which wraps it as Next.js Route
Handlers, and `zod`.

```ts
// src/app/api/mcp/route.ts  (sketch: check the current mcp-handler / SDK API)
import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import { getEvents } from "@/lib/events/get-events";

const handler = createMcpHandler((server) => {
  server.tool(
    "search_events",
    "Search upcoming events (concerts, movies, theatre…) at venues in Belgium.",
    {
      language: z.enum(["en", "fr", "nl"]).default("en"),
      venue: z.string().optional().describe("venue code, e.g. 'ab'"),
      category: z.string().optional(),
      dateFrom: z.string().optional().describe("YYYY-MM-DD"),
      limit: z.number().int().max(50).default(20),
    },
    async ({ language, venue, limit }) => {
      const events = (await getEvents({ language, venue })).slice(0, limit);
      // Keep results small: an AI context is limited. Send only the useful fields.
      const short = events.map((e) => ({
        id: e.id, title: e.title, category: e.category, city: e.location.city,
        start: e.sessions[0]?.start, url: e.url,
      }));
      return { content: [{ type: "text", text: JSON.stringify(short) }] };
    },
  );

  // later: get_event (full details by id), list_venues, my_liked_events (needs auth)
});

export { handler as GET, handler as POST, handler as DELETE };
```

Things to notice:

- `limit` and the short result shape matter: the scraper docs already cap descriptions at ~500 chars "when sent to the
  MCP". A tool that returns 1500 full events fills the AI's context.
- The filters (`category`, `dateFrom`…) are the "extra filters" of task 00006. Add them to `getEvents()` once, and the
  REST API, the website and the MCP get them all.

---

## Decisions to make when we start

1. **Who can call it?**
   - Only you → a bearer token (`MCP_TOKEN`, separate from `EVENTS_FETCH_TOKEN`), checked like in task 00005.
   - Other people's clients → the MCP spec uses **OAuth**. Much more work: later still.
2. **User-specific tools** ("events I liked", "mark as will attend") need to know the user, so they depend on the
   website's authentication. Read-only search doesn't.
3. **Stateless mode**: yes, unless a feature really needs sessions.

## Done when

- [ ] Claude Desktop / Claude Code connects to `https://<domain>/api/mcp` and lists the tools
- [ ] `search_events` returns the same events as `GET /api/events` for the same filters
- [ ] Without the token → refused
