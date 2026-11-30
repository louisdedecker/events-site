# 025 · MCP: `search_events` tool (first working server, local)

> Part of the MCP plan, task 024 (read it first for the concepts). This task builds the endpoint and the first
> tool, and tests it **locally**. Deploy is task 027.

## High-level overview
1. install `mcp-handler` and `@modelcontextprotocol/server` (`zod` 4 is already installed)
2. the tool's logic in `src/lib/mcp/search-events.ts`: a plain function, unit tested, no HTTP
3. the route `src/app/api/mcp/route.ts`: registers the tool with `mcp-handler`
4. try it by hand with the **MCP Inspector**, then with **Claude Code** as a real AI host
5. document `/api/mcp` in `documentation/api-endpoints.md`, update `mcp-specs.md`

## 1 · Packages
```bash
npm install mcp-handler@^2 @modelcontextprotocol/server@^2
```
`mcp-handler` 2.x lists `@vercel/otel` and `@opentelemetry/api` as peer dependencies (Vercel observability). Check if
npm asks for them; if the build works without, don't add them.

## 2 · The tool's logic: `src/lib/mcp/search-events.ts`
Same pipeline as the website's list page: `getEvents()` → `filterEvents()` → keep the first `limit` → **short** shape.

```ts
// src/lib/mcp/search-events.ts (sketch)
import { z } from "zod";
import { getEvents } from "@/lib/events/get-events";
import { filterEvents } from "@/lib/events/filter-events";

export const searchEventsInput = z.object({
  q: z.string().optional().describe("Free-text words, all must match (title, venue, tags…), e.g. 'jazz'"),
  category: z.enum(["concert", "movie", "theatre", "comedy", "dance", "exhibition", "festival", "workshop", "other"]).optional(),
  venue: z.string().optional().describe("Venue code from list_venues, e.g. 'ab'"),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("First day, YYYY-MM-DD, included"),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Last day, YYYY-MM-DD, included"),
  language: z.enum(["en", "fr", "nl"]).default("en").describe("Language of the texts: the user's language. Write q in this language too: the search runs on this translation"),
  limit: z.number().int().min(1).max(50).default(10),
});

export async function searchEvents(args: z.infer<typeof searchEventsInput>) {
  const all = await getEvents({ language: args.language, venue: args.venue });
  // two passes, like the website (task 022): first "from today on", THEN the model's filters. In one call,
  // `from` / `to` would replace `upcoming` (filterEvents: from/to win), and from:"2026-01-01" would bring back the past
  const upcoming = filterEvents(all, { upcoming: true });
  const found = filterEvents(upcoming, { category: args.category, q: args.q, from: args.from, to: args.to });
  return {
    total: found.length,  // the model knows if there are more than it got
    events: found.slice(0, args.limit).map((e) => ({
      id: e.id,
      title: e.title,
      category: e.category,
      venue: e.location.venue,
      city: e.location.city,
      dates: e.sessions.slice(0, 3).map((s) => s.start), // first 3 sessions are enough for a list
      url: e.url,
    })),
  };
}
```

Why a separate file and not everything in `route.ts`: the test calls `searchEvents()` directly, against the test
database, like `get-events.test.ts` does. No HTTP, no MCP protocol in the test.

The model knows today's date (the host tells it), so it converts "this weekend" into `from` / `to` itself. That's why
there is no `when` argument: `from` / `to` cover everything, with less to explain.

**Never past events** (decision in task 024): the tool only returns events with a session **today or later**
(Belgian time, `todayInBelgium()`), whatever the arguments. An exhibition that opened in October and is still on
counts as today. There is no `include_past` argument: a `from` before today simply finds nothing older than today.
The `dates` in the result also skip the sessions already over. The description says it, so the model doesn't
promise the user last month's concerts.

## 3 · The route: `src/app/api/mcp/route.ts`
```ts
// src/app/api/mcp/route.ts (sketch: check against the mcp-handler 2.x README)
import { createMcpHandler } from "mcp-handler";
import { searchEvents, searchEventsInput } from "@/lib/mcp/search-events";

const handler = createMcpHandler(
  (server) => {
    server.registerTool(
      "search_events",
      {
        title: "Search events",
        description:
          "Search upcoming events (concerts, movies, theatre, exhibitions…) at venues in Belgium. " +
          "Returns at most `limit` short results and `total`. Use get_event for full details of one event.",
        inputSchema: searchEventsInput,
        annotations: { readOnlyHint: true },
      },
      async (args) => {
        const result = await searchEvents(args);
        return { content: [{ type: "text", text: JSON.stringify(result) }] };
      },
    );
  },
  { serverInfo: { name: "bel-events", version: "0.1.0" } },
);

export { handler as GET, handler as POST };
```
- `export { handler as GET, handler as POST }`: one function answers both methods; MCP messages are POSTs
- the route must run on the **Node.js runtime** (the default), because `getEvents()` uses `pg`
- the `[locale]` proxy (next-intl) doesn't touch `/api/mcp`: the `matcher` in `src/proxy.ts` already skips `/api`

## 4 · Try it

**MCP Inspector** (a web UI, the "Bruno" of MCP):
```bash
npm run dev
npx @modelcontextprotocol/inspector
# in the UI: transport "Streamable HTTP", URL http://localhost:3000/api/mcp → Connect → Tools → search_events
```
You see the tool list, the JSON Schema made from zod, and the raw JSON-RPC messages from task 024.

**Claude Code** (a real AI host):
```bash
claude mcp add --transport http bel-events-local http://localhost:3000/api/mcp
# then, in a new Claude Code session: "which concerts are on in Brussels this week?"
```
Check that the model calls `search_events` with sensible arguments. If it doesn't, the **description** needs work.

## 5 · Tests
- `src/lib/mcp/search-events.test.ts`: fixtures in the test DB (same setup as `get-events.test.ts`):
  - filters by category / q / venue / from-to, like `GET /api/events`
  - past events are left out, **also** with a `from` before today (the two-pass trap above); today's events and a
    still-running exhibition are kept
  - `limit` is respected, `total` counts all matches
  - the result has only the short fields
- the route itself is checked by hand with the Inspector (the protocol is the library's job)

## How we built it (2026-11-30)
What changed compared to the sketches above, and why.

**Packages:** `npm install mcp-handler@^2 @modelcontextprotocol/server@^2 zod@^4`. `zod` was only in
`node_modules` as a dependency of another package (better-auth), not in our `package.json`: now it is, since our code
imports it. npm didn't ask for the `@vercel/otel` peer dependencies and the build works without them.

**Errors the model can fix: `ToolInputError`** (`src/lib/mcp/common.ts`). The lib functions *throw* it ("No venue
with the code 'x'. Call list_venues…"); the route catches it and returns a result with `isError: true`. Any other
error (database down) also becomes `isError: true`, but with a generic sentence; the details go to the log only, like
`GET /api/events`. One helper in the route does this for every tool:

```ts
// src/app/api/mcp/route.ts (simplified)
async function run(tool: string, args: unknown, fn: () => Promise<unknown>) {
  try {
    const data = await fn();
    console.log(`[mcp] ${tool} ${JSON.stringify(args)} ok`);
    return { content: [{ type: "text", text: JSON.stringify(data) }] };
  } catch (err) {
    if (err instanceof ToolInputError) return { content: [{ type: "text", text: err.message }], isError: true };
    console.error(`[mcp] ${tool} failed`, err);
    return { content: [{ type: "text", text: "The events service is unavailable, try again later." }], isError: true };
  }
}
```

**Unknown venue:** the sketch would return `total: 0`, and the model would tell the user "nothing on". Now
`searchEvents()` checks the code against `getVenues()` and answers "call list_venues". Codes are lowercased first
(`AB` → `ab`), like `GET /api/events`: the model sent `AB` once in the Inspector.

**`today` parameter:** `searchEvents(args, today?)` takes the day to count from, like `filterEvents()`. The fixtures
are in 2027, so the tests pass `today: "2027-02-15"` to check that the 1 February jazz night is left out, also with
`from: "2027-01-01"` (the two-pass trap).

**Result shape:** `subtitle` added when there is one (often the most useful line: "Punkalicious ear candy"); an
exhibition's date shows its last day (`"2027-01-15 → 2027-04-30"`); `moreDates` says how many dates were cut after
the first 3.

**Server `instructions`:** a sentence `mcp-handler` sends at `initialize`, read by the model once: what the server is,
the usual flow (list_venues → search_events → get_event), "give the user the event's url".

**Route test** (`src/app/api/mcp/route.test.ts`): the sketch said "checked by hand only", but the handler is a plain
`(Request) => Response`, so Vitest can POST JSON-RPC to it, like `GET /api/events`'s test. It checks `initialize`,
`tools/list` (3 tools, read-only, JSON Schema), a 3-tool chain, `isError` results and zod rejecting bad input. The
answer comes as one Server-Sent Event (`event: message` / `data: {…}`): the test reads the `data:` line.

**Checked by hand:** Inspector CLI `tools/list --strict` (no schema warnings), `tools/call` with good and bad
arguments, against the dev database. Then **Claude Code** headless, with the server passed inline (`--mcp-config`, the
user's Claude config untouched): *"What's on at the AB this week? Then tell me more about the first one."* → the
model called `list_venues`, `search_events(venue: "ab", from: "2026-11-30", to: "2026-12-06", limit: 50)`,
`get_event(…)` and answered with 19 events and VOILÀ's details (support acts, prices, ticket link).

## Done when
- ✅ packages installed, `npm run build` and `npm run typecheck` pass
- ✅ `searchEvents()` + tests
- ✅ `/api/mcp` with `search_events`, works in the MCP Inspector
- ✅ Claude Code answers a question with our events on `localhost`
- ✅ `api-endpoints.md` (`/api/mcp`) and `mcp-specs.md` status updated
