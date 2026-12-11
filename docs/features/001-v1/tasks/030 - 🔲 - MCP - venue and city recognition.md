# 030 · MCP: venue and city recognition

> Follows tasks 025–026 (the tools exist). Spec: `docs/features/001-v1/specs/mcp-specs.md`.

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

## How it was built (2026-12-02)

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

- `src/lib/mcp/instructions.ts`: `buildInstructions(venues)` groups the venues by city (`Map.groupBy`) and returns the
  text; with an empty list it leaves the "Venues: …" sentence out
- `src/lib/mcp/handler-cache.ts`: the lazy cache. Its clock and its database read are parameters, so the tests can
  jump 24 h ahead or make the database fail:
```ts
export function createHandlerCache<V, H>({ load, make, maxAgeMs, now = Date.now }: Options<V, H>) {
  let cached: { key: string; handler: H; checkedAt: number } | undefined;
  return async function get(): Promise<H> {
    if (cached && now() - cached.checkedAt < maxAgeMs) return cached.handler;
    let venues: V[];
    try { venues = await load(); }
    catch (err) { return cached?.handler ?? make([]); }      // database down: old handler, or the generic text
    const key = JSON.stringify(venues);                      // code, name or city changed → other key
    cached = { key, handler: cached?.key === key ? cached.handler : make(venues), checkedAt: now() };
    return cached.handler;
  };
}
// route.ts
const getHandler = createHandlerCache({ load: getVenues, make: makeHandler, maxAgeMs: 24 * 60 * 60_000 });
```
After a database failure nothing is marked as checked: the next request asks for the venues again.

### 2. Venue full name or code
**No REST API change.** The MCP tools don't call `GET /api/events` over HTTP: they call the same functions in
`src/lib` (spec D5, "a tool is a thin wrapper"). The MCP turns the name into the code **before** calling
`getEvents({ venue: code })`, so `getEvents()`, the REST API (`venue` = code) and the website stay as they are.

`resolveVenue()` (`src/lib/mcp/common.ts`) compares **whole words**, not substrings: "De Roma" contains the letters
"om" but is not the venue OM.
```ts
const wordsOf = (text: string) => fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);   // "OM Liège" → ["om", "liege"]

const exact = venues.find((v) => same(v.code) || same(v.name));                 // "ab", "ancienne-belgique"
const matches = venues.filter((v) => allIn(name, words)                         // "OM Liège" has all of "OM"
  || allIn(wordsOf(v.code), words)                                              // "the AB" has the code "ab"
  || allIn(words, name));                                                       // "Lotto" is in "Lotto Arena"
return matches.length === 1 ? matches[0].code : undefined;                      // several venues → an error, no guess
```
The error for no match lists the valid names, so the model can retry without calling `list_venues`:
`No venue 'Vooruit'. Venues: Ancienne Belgique, Botanique, …`

### 3. City filter
`events.city` exists in the database (`src/db/schema.ts`), in one spelling ("Brussels", "Antwerp", "Liège"). Users
write it in their language, so we map the usual names to that spelling:

`src/lib/mcp/cities.ts` holds the aliases in a `Map` (keys already folded: "Lüttich" is looked up as "luttich"):
```ts
const CITY_ALIASES = new Map([["bruxelles", "brussels"], ["anvers", "antwerp"], ["luttich", "liege"], …]);
// search-events.ts
const inCity = city ? upcoming.filter((e) => normalizeCity(e.location.city) === city) : upcoming;
```
A city we have no venue in (e.g. "Ghent" today) → empty result plus a `hint`: `No venues in Ghent yet. Cities: …`.

### 4. `list_venues` and descriptions
- `getVenues()` also returns `city`: the most frequent city of the venue's current events (SQL `mode()`), as an event
  can take place elsewhere; the website dropdown ignores the extra field
- `list_venues`: `{ code, name, city }`
- `search_events` description: "venues in Belgium (Antwerp, Brussels, Liège)", the cities from the database; `venue` arg: "venue name or code"; new
  `city` arg

### Tests
- `resolveVenue`: code, name, other case, accents, "the AB", unknown
- `normalizeCity`: the aliases, unknown city kept as is
- `searchEvents`: `city` filter, venue by name, error message on an unknown venue
- `buildInstructions`: the list grouped by city
- `createHandlerCache`: 24 h, changed venues, database down
- by hand, with Claude Code (`claude -p`) connected to dev: one tool call each, without `list_venues`:
  - "anything at Reflektor?" → `search_events {"venue":"Reflektor", …}`, 31 events
  - "concerts in Antwerpen" → `search_events {"category":"concert","city":"Antwerpen", …}`, 224 events
  - "anything on in Ghent?" → `search_events {"city":"Ghent", …}`, the answer says which cities are covered

### Documentation
- `docs/mcp-documentation.md`: new `city` arg, venue by name, dynamic instructions
- `docs/features/001-v1/specs/mcp-specs.md`: features + status

## Decisions
1. **Venue list in the instructions: built from the database**, all venues with current events (`getVenues()`),
   grouped by city, cached **24 h** in memory (lazy, no cron). It can't go out of date when a scraper is added.
2. **The MCP accepts the venue's full name** ("Ancienne Belgique") as well as its code ("ab"), any case, with or
   without accents. Resolved inside the MCP (`resolveVenue()`): no change to the REST API or `getEvents()`.

## Steps
- ✅ instructions built from the database (+ fallback)
- ✅ `search_events`: venue by name or code
- ✅ `search_events`: `city` filter with aliases
- ✅ `list_venues` returns the city; descriptions updated
- ✅ tests
- ✅ checked by hand with Claude Code (dev)
- ✅ docs updated (`mcp-documentation.md`, `mcp-specs.md`)

### To do (found in the review, 2026-12-02)
- 🔲 `venue` also accepts the names shown in the results: "Vorst Nationaal" (93 of the 98 Forest National events),
  off-site places ("KMSKA", "Orangerie"); today: an error that lists the valid venues
- 🔲 `city: "Brussels, Belgium"` → finds Brussels (today: no events and a misleading hint)
- 🔲 an empty venue list (before the first import) is not kept for 24 h
- 🔲 an unreachable database doesn't make `initialize` / `tools/list` wait (e.g. a connection timeout)
- 🔲 check whether Trix lists its shows twice (Dutch and English pages), noticed by Claude in the Antwerpen answer;
  if so, fix it in the scraper
