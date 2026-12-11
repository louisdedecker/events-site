# 026 · MCP: `get_event` and `list_venues` tools

> Part of the MCP plan, task 024. Needs task 025 (`/api/mcp` and `search_events` exist).

## High-level overview
Two more read-only tools, so the model can **chain** calls:

```
"anything at the AB on Saturday? tell me more about the first one"
  → list_venues()                         learns that "AB" = code "ab"
  → search_events(venue:"ab", from:…, to:…)
  → get_event(id:"ab:12345")              full details of the one the user picked
```

| Tool | Input | Returns | Reuses |
|---|---|---|---|
| `get_event` | `id`, `language` | one event: title, subtitle, description (≤ 500 chars), venue + address, all sessions, price / tickets if known, url | `getEvent()` |
| `list_venues` | none | venues `{ code, name }` with current events + the category list | `getVenues()` |

## `get_event`
```ts
// src/lib/mcp/get-event.ts (sketch)
export const getEventInput = z.object({
  id: z.string().describe("Event id from search_events, e.g. 'ab:12345'"),
  language: z.enum(["en", "fr", "nl"]).default("en"),
});

export async function getEventDetails({ id, language }: z.infer<typeof getEventInput>) {
  const e = await getEvent(id, language);
  if (!e) return null; // the route turns this into isError: "no event with this id, use search_events"
  // never past events (task 024): an event that is over is treated like "not found"
  if (filterEvents([e], { upcoming: true }).length === 0) return null;
  return {
    id: e.id, title: e.title, subtitle: e.subtitle, category: e.category,
    description: e.description?.slice(0, 500),   // the scraper docs: ~500 chars max for the MCP
    venue: e.location.venue, address: e.location.address, city: e.location.city,
    sessions: e.sessions,                         // all of them here, minus the ones already over (task 024)
    url: e.url,
  };
}
```

Unknown id → a result with `isError: true` and a message the model can act on, not an exception: the model reads it,
and can search again.

## `list_venues`
Without it, the model guesses venue codes ("ancienne-belgique"? "AB"?) and gets nothing. With it, it knows the exact
values. It returns the categories too, so the model doesn't invent one.

```ts
// result
{ "venues": [ { "code": "ab", "name": "Ancienne Belgique" }, … ],
  "categories": ["concert", "movie", "theatre", …] }
```

## Descriptions
Update `search_events`'s description: *"Use list_venues first to get valid venue codes."* Then test with Claude Code
that the model really calls `list_venues` when the user names a venue.

## Tests
- `get-event.test.ts`: existing id → details; unknown id → `null`; description cut at 500 chars
- `list-venues.test.ts`: only venues with current events (same rule as `getVenues()`)

## How we built it (2026-11-30)
Built together with task 025, same patterns (`ToolInputError`, `today` parameter, the `run()` helper in the route).

**`get_event`** (`src/lib/mcp/get-event.ts`): unknown id and past event both throw `ToolInputError` ("No upcoming event
with the id 'x'. Use search_events…"), so the route answers `isError: true`. The result also has `tags`, `language`
(of the performance) and `details` (director, cast, duration… per category), keys without a value left out. The
description is cut by `shorten()`: at 500 characters, on the last space, with "…":

```ts
export function shorten(text: string, max = 500): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);              // keep room for "…"
  const lastSpace = cut.lastIndexOf(" ");
  // cut on a word boundary, unless the only space is very early (one huge word)
  return `${(lastSpace > max / 2 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}
```

**`list_venues`** (`src/lib/mcp/list-venues.ts`): `getVenues()` (venues with current events) + the category enum
from the database schema. The tool has no `inputSchema`: the SDK lists it with an empty object schema.

**Descriptions:** `search_events` says "When the user names a venue, call list_venues first to get its code";
`list_venues` says it too, from its side. With Claude Code (task 025's test) the model called `list_venues` first,
without being asked.

## Done when
- ✅ `get_event` + tests
- ✅ `list_venues` + tests
- ✅ in Claude Code, a question naming a venue and asking for details chains the 3 tools
- ✅ `api-endpoints.md` and `mcp-specs.md` status updated
