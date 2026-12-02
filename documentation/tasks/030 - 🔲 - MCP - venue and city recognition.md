# 030 · MCP: venue and city recognition

> Follows tasks 025–026 (the tools exist). Spec: `documentation/specs/mcp-specs.md`.

## The question that started it
*"Suppose a user asks for events in [name]: how does the model know it can use my connector? Should the
documentation or info of the MCP contain all the venue names to make that easier?"*

### How a model picks a connector
The model never "knows" the connector: it only sees **text** the server sends when the host (claude.ai, Claude
Code…) connects:
1. the server `instructions` (`src/app/api/mcp/route.ts`): *"bel-events: upcoming cultural events … in Belgium…"*
2. each tool's name, description and argument descriptions

When the user asks a question, the model matches it **by meaning** against that text. Some hosts, when many tools are
connected, first show the model only the tool **names** and let it search the descriptions: the words we use matter
even more there.

| User says | Model finds the connector? |
|---|---|
| "events in Brussels" | ✅ the description says "venues in Belgium (Brussels, …)" |
| "events at Ancienne Belgique" | ✅ likely: famous venue, and it's the example in the descriptions |
| "events at Reflektor" / "at OM" | ⚠️ unsure: the model may not know these are Belgian venues, it may answer from memory or search the web |
| "events in Antwerp" / "à Liège" | ⚠️ it finds the connector, but there is **no city filter**: it puts "Antwerp" in `q`, which only searches title, description and tags → few or no results |

### What we have today (dev DB, 2026-12-01)
9 venues, 3 cities. The list is **short**, so putting all of it in the instructions costs few tokens.

| code | name | city |
|---|---|---|
| ab | Ancienne Belgique | Brussels |
| botanique | Botanique | Brussels |
| cirque-royal | Cirque Royal | Brussels |
| forest-national | Forest National | Brussels |
| afas-dome | AFAS Dome | Antwerp |
| lotto-arena | Lotto Arena | Antwerp |
| trix | Trix | Antwerp |
| om-liege | OM | Liège |
| reflektor-liege | Reflektor | Liège |

## High-level overview
Four small changes, all in the MCP (`src/lib/mcp/`, `src/app/api/mcp/route.ts`):

1. **Instructions name the venues and cities**, built from the database, not typed by hand: the list stays right when
   a scraper is added or a venue has no events left (decision 1).
2. **`search_events` accepts the venue's full name** (`"Ancienne Belgique"`, `"ancienne belgique"`, `"Reflektor"`)
   as well as its code (`"ab"`): the model doesn't need `list_venues` first. No match → an error that lists the valid
   venues (decision 2).
3. **A `city` filter** on `search_events` (`"Antwerp"`, `"Antwerpen"`, `"Anvers"` all work).
4. **`list_venues` returns the city** of each venue, and the descriptions mention cities.

```
"anything at Reflektor this weekend?"
  before: model may not pick bel-events; if it does: list_venues → search_events(venue:"reflektor-liege", …)
  after:  instructions list "Reflektor (Liège)" → search_events(venue:"Reflektor", from:…, to:…)   one call
"concerts in Antwerpen?"
  before: search_events(q:"Antwerpen", category:"concert") → 0 results
  after:  search_events(city:"Antwerpen", category:"concert") → Trix, Lotto Arena, AFAS Dome
```

## Implementation

### 1. Instructions built from the database
The host reads `instructions` **once**, when it connects (the `initialize` call). Today they are a constant string in
`createMcpHandler(…, { instructions })`, made when the module loads, and `mcp-handler` takes them as a fixed text
when the handler is created, not per request. So we build the handler with the current list, and rebuild it when the
list changes.

**No cron**: nothing runs on a schedule and nothing is pushed to the clients. A **lazy cache** in the server's memory
(like the rate limiter, fine with one container on Coolify) is checked when a request arrives:

```
request arrives at /api/mcp
  ├─ cache younger than 24 h?  → use the cached handler (no DB query)
  └─ older, or empty?          → getVenues() (one small query)
        ├─ same venues as before → keep the handler, reset the timer
        └─ list changed          → build a new handler with the new instructions
```

24 h (decision 1): the list only changes when a scraper is added or a venue runs out of events, and a client keeps the
instructions it got until it reconnects anyway. A restart of the container empties the cache: the first request fills
it.

```ts
// src/lib/mcp/instructions.ts (sketch)
export function buildInstructions(venues: { name: string; city: string }[]): string {
  // group by city: "Brussels: Ancienne Belgique, Botanique, …; Antwerp: Trix, …"
  const byCity = Map.groupBy(venues, (v) => v.city);
  const list = [...byCity].map(([city, vs]) => `${city}: ${vs.map((v) => v.name).join(", ")}`).join("; ");
  return (
    "bel-events: upcoming cultural events (concerts, movies, theatre, exhibitions…) scraped from venues' websites " +
    `in Belgium. Venues: ${list}. Read-only. Typical flow: search_events → get_event. ` +
    "Give the user the event's url so they can check it and buy tickets on the venue's site."
  );
}
```

```ts
// src/app/api/mcp/route.ts (sketch): one handler per venue list, checked at most every 24 h
let cached: { key: string; handler: (r: Request) => Promise<Response>; at: number } | undefined;

async function getHandler() {
  if (cached && Date.now() - cached.at < 24 * 60 * 60_000) return cached.handler;   // 24 h
  const venues = await getVenues();                       // now with `city`
  const key = venues.map((v) => v.code).join(",");
  if (cached?.key !== key) cached = { key, handler: makeHandler(buildInstructions(venues)), at: 0 };
  cached.at = Date.now();
  return cached.handler;
}
```

If the DB is down, `getVenues()` throws: we keep the old handler, or use the generic text (no venue list) when there
is none yet, so the server still answers.

### 2. Venue full name or code
**No REST API change.** The MCP tools don't call `GET /api/events` over HTTP: they call the same functions in
`src/lib` (spec D5, "a tool is a thin wrapper"). The MCP turns the name into the code **before** calling
`getEvents({ venue: code })`, so `getEvents()`, the REST API (`venue` = code) and the website stay as they are.

```ts
// src/lib/mcp/common.ts (sketch)
/** "AB", "ab", "Ancienne Belgique", "ancienne belgique" → "ab"; unknown → undefined. */
export function resolveVenue(input: string, venues: { code: string; name: string }[]): string | undefined {
  const x = fold(input.trim());                           // lowercase, no accents (filter-events.ts)
  return (
    venues.find((v) => v.code === x || fold(v.name) === x)?.code ??
    venues.find((v) => fold(v.name).includes(x) || x.includes(fold(v.name)))?.code   // "the AB" , "OM Liège"
  );
}
```
The error for no match lists the valid names, so the model can retry without calling `list_venues`:
`No venue 'Vooruit'. Venues: Ancienne Belgique, Botanique, …`

### 3. City filter
`events.city` exists in the database (`src/db/schema.ts`), in one spelling ("Brussels", "Antwerp", "Liège"). Users
write it in their language, so we map the usual names to that spelling:

```ts
// src/lib/mcp/cities.ts (sketch)
const CITY_ALIASES: Record<string, string> = {
  bruxelles: "brussels", brussel: "brussels",
  antwerpen: "antwerp", anvers: "antwerp",
  luik: "liege", lüttich: "liege",
  gent: "ghent", gand: "ghent",
};
export const normalizeCity = (input: string) => CITY_ALIASES[fold(input)] ?? fold(input);
// filter: events where normalizeCity(e.location.city) === normalizeCity(args.city)
```
A city we have no venue in (e.g. "Ghent" today) → empty result plus a hint: `No venues in Ghent yet. Cities: …`.

### 4. `list_venues` and descriptions
- `getVenues()` also returns `city` (from the venue's events); the website dropdown ignores the extra field
- `list_venues`: `{ code, name, city }`
- `search_events` description: "venues in Brussels, Antwerp and Liège"; `venue` arg: "venue name or code"; new
  `city` arg

### Tests
- `resolveVenue`: code, name, other case, accents, "the AB", unknown
- `normalizeCity`: the aliases, unknown city kept as is
- `searchEvents`: `city` filter, venue by name, error message on an unknown venue
- `buildInstructions`: the list grouped by city
- by hand, with Claude Code connected to dev: "anything at Reflektor?" and "concerts in Antwerpen" → the right tool
  call, without `list_venues`

### Documentation
- `documentation/mcp-documentation.md`: new `city` arg, venue by name, dynamic instructions
- `documentation/specs/mcp-specs.md`: features + status

## Decisions
1. **Venue list in the instructions: built from the database**, all venues with current events (`getVenues()`),
   grouped by city, cached **24 h** in memory (lazy, no cron). It can't go out of date when a scraper is added.
2. **The MCP accepts the venue's full name** ("Ancienne Belgique") as well as its code ("ab"), any case, with or
   without accents. Resolved inside the MCP (`resolveVenue()`): no change to the REST API or `getEvents()`.

## Open questions
(asked one by one in the chat, answers written here as decisions)

## Steps
- 🔲 instructions built from the database (+ fallback)
- 🔲 `search_events`: venue by name or code
- 🔲 `search_events`: `city` filter with aliases
- 🔲 `list_venues` returns the city; descriptions updated
- 🔲 tests
- 🔲 checked by hand with Claude Code (dev)
- 🔲 docs updated (`mcp-documentation.md`, `mcp-specs.md`)
