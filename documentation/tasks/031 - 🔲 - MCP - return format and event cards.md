# 031 · MCP: return format and event cards

> Follows tasks 025–026 (the tools exist). Spec: `documentation/specs/mcp-specs.md`.

## The question that started it
*"Did I set the return format somewhere, or does the model improvise? I'd like to return small event cards,
possible?"*

### Today: the model improvises the presentation
The server sets **what** comes back, not **how it is shown**:
- each tool returns **JSON as text**: `run()` in `src/app/api/mcp/route.ts` does
  `content: [{ type: "text", text: JSON.stringify(data) }]`
- the shape is fixed by `src/lib/mcp/search-events.ts` (`id, title, subtitle, category, venue, city, dates, url`) and
  `get-event.ts`
- the only presentation hint is one sentence in the server `instructions`: *"Give the user the event's url…"*

So the model reads the JSON and writes its own answer: a bullet list, a table, prose… it changes from one answer
(and one host) to the next. No image is sent today (`search_events` has no `thumbnail`), so a picture can't appear.

### Three levels of control

| Level | What it is | Result in claude.ai | Works in |
|---|---|---|---|
| 1. **Format hints** | instructions / tool description say *"show each event as: **title** · date · venue · link"* | a consistent Markdown list, no images, no real card | every host (the model may still deviate) |
| 2. **`structuredContent` + `outputSchema`** | the tool also returns typed JSON, declared in advance | nothing visible changes: it is for programs, not humans | hosts that read it |
| 3. **MCP Apps** (UI extension) | the tool points to an HTML page (`ui://…`) that the host shows **inside the chat** in a sandboxed iframe, fed with the tool's result | **real cards**: image, title, date, venue, button | claude.ai, Claude Desktop, ChatGPT, VS Code…; other hosts fall back to the text |

**Small event cards = level 3**, with level 1 as fallback for hosts without MCP Apps.

## High-level overview (level 3 + 1)
1. `search_events` (and maybe `get_event`) add `thumbnail` to each event and return it **twice**:
   `structuredContent` (for the card page) and the JSON text (for the model, and hosts without UI).
2. The server registers **one HTML resource**, `ui://bel-events/event-cards.html`: a small self-contained page
   (HTML + CSS + a bit of JS) that receives the tool result and draws the cards.
3. The tool's `_meta.ui.resourceUri` points to that page: the host fetches it once, renders it under the model's
   answer, and passes it the result.
4. The page declares the image domains it loads (CSP), since venue images come from the venues' sites.
5. The instructions tell the model *"the user already sees the cards: don't repeat every event, comment on them"*
   (otherwise the answer shows each event twice).

```
user: "concerts in Brussels this weekend?"
  model → search_events(category:"concert", from:…, to:…)
  server → { content: [text JSON], structuredContent: { total, events:[{…, thumbnail}] } }
           + tool _meta.ui.resourceUri = "ui://bel-events/event-cards.html"
  host  → loads the page in an iframe, sends it the result → 5 small cards
  model → "Here are 5 concerts; Arctic Monkeys at AB is almost sold out…"
```

## Package check (2026-12-01) ✅
Done by reading the installed packages and the npm registry; nothing installed, no code changed.

| Need | Status | Where |
|---|---|---|
| `_meta` on a tool (`_meta.ui.resourceUri`) | ✅ supported | `registerTool(name, { …, _meta })` in `@modelcontextprotocol/server` 2.4.0 |
| a resource for the page (`ui://…`) | ✅ supported | `registerResource(name, uri, config, callback)`, same package |
| `structuredContent` in a tool result | ✅ supported | `CallToolResult`, same package |
| `mcp-handler` passes them through | ✅ | `mcp-handler` 2.4.0 hands us the same `McpServer` type from `@modelcontextprotocol/server` |
| an MCP Apps helper library | ✅ exists | **`@modelcontextprotocol/ext-apps` 2.0.4** (official, updated 2026-10-27), built for SDK v2 |

`@modelcontextprotocol/ext-apps` gives two halves:
- **server** (`@modelcontextprotocol/ext-apps/server`): `registerAppTool()` and `registerAppResource()`, thin
  wrappers that fill `_meta.ui` and the MIME type `text/html;profile=mcp-app` (`RESOURCE_MIME_TYPE`) for us; their
  `server` parameter is `Pick<McpServer, "registerTool">`, so the `server` mcp-handler gives us fits directly
- **page** (`@modelcontextprotocol/ext-apps`): the `App` class (`ontoolresult`, `openLink`) and
  `applyHostStyleVariables()` / `applyHostFonts()` for the host's theme (decision 4); `app-with-deps` is a ready-made
  browser bundle (~540 KB unminified) we can inline in the page or bundle ourselves
- CSP on the resource: `_meta.ui.csp.resourceDomains` (images) and `connectDomains` (fetch), as in the sketch

Peer dependencies: `zod ^4.2` (we have 4.6.7 ✅), `@modelcontextprotocol/server` and `core ^2` (2.4.0 ✅),
`@modelcontextprotocol/client ^2` (**not installed**: `npm install` adds it, the page code imports it), `react`
optional (not needed: plain HTML page).

Nothing in our stateless setup blocks it: a host without MCP Apps ignores `_meta.ui` and reads the text content, so
we don't need to detect the client's capabilities (`getUiCapability()` exists if we ever do).

Still to check while building 🔲 (can't be checked from the packages): that claude.ai shows the cards from our
server, that the venue image domains load under the CSP, and how links open (`app.openLink`) in claude.ai.

## Implementation (sketch, to confirm while building)

### The tool points to the page
```ts
// route.ts
import { registerAppTool } from "@modelcontextprotocol/ext-apps/server";
const CARDS_URI = "ui://bel-events/event-cards.html";

registerAppTool(
  server,
  "search_events",
  {
    title: "Search events",
    description: "…",
    inputSchema: searchEventsInput,
    _meta: { ui: { resourceUri: CARDS_URI } }, // ← MCP Apps: "render my result with this page"
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async (args) => run("search_events", args, () => searchEvents(args)),
);
```

### The result carries the data twice
```ts
// run(): data for the model (text) AND for the card page (structuredContent)
return {
  content: [{ type: "text", text: JSON.stringify(data) }],
  structuredContent: data,
};
```

### The page is a resource
```ts
import { registerAppResource, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";

registerAppResource(
  server,
  "event-cards",
  CARDS_URI,
  { mimeType: RESOURCE_MIME_TYPE }, // "text/html;profile=mcp-app"
  async () => ({
    contents: [{
      uri: CARDS_URI,
      mimeType: RESOURCE_MIME_TYPE,
      text: EVENT_CARDS_HTML, // one HTML string: markup + <style> + <script>
      _meta: { ui: { csp: { resourceDomains: ["https://www.abconcerts.be", "…"] } } }, // images allowed
    }],
  }),
);
```

### Inside the page
```js
// the page talks to the host with postMessage; the @modelcontextprotocol/ext-apps helper wraps it
const app = new App({ name: "bel-events cards", version: "1.0.0" });
app.ontoolresult = ({ structuredContent }) => render(structuredContent.events);
await app.connect();

function render(events) {
  document.body.innerHTML = events.map((e) => `
    <a class="card" href="${e.url}" target="_blank">
      <img src="${e.thumbnail}" alt="">
      <strong>${e.title}</strong>
      <span>${e.dates[0]} · ${e.venue}, ${e.city}</span>
    </a>`).join(""); // (escaped in the real code)
}
```

Notes:
- the page **cannot** reuse the React `EventCard` (`src/components/event-card.tsx`): it runs in the host's iframe,
  not in our Next.js app. It is a separate small card; the CLAUDE.md "one EventCard" rule is about the website.
- the iframe is sandboxed: links open through the host (`app.openLink`) rather than plain `href` in some hosts.

## Decisions
1. **Approach: MCP Apps cards + format hints as fallback.** Real cards (image, title, date, venue) where the host
   supports MCP Apps (claude.ai, Claude Desktop, ChatGPT, VS Code); the format hints in the instructions keep the
   text answer consistent in the other hosts.
2. **A card shows:** the image (`thumbnail`, else `image`), title and subtitle, the first date (+ "+N dates" when
   there are more), venue and city, the category as a small label, and **one link: the event on the venue's site**
   (`url`, where tickets are bought, as the instructions already ask). No link to our own `/events/…` page.
   `search_events` therefore adds `thumbnail` to each event.

3. **Both tools get cards, one page.** `search_events` → a list of small cards; `get_event` → one big card with the
   description, every date with its status (available, sold out…), prices and the ticket link. Both point to the same
   `ui://bel-events/event-cards.html`, which picks the layout from the data it receives (`events` array → list,
   one event → big card).
4. **Look: neutral, following the host.** The cards use the host's light / dark theme and fonts (MCP Apps passes
   them to the page as CSS variables), so they blend into claude.ai or ChatGPT. The design gets refined later, once
   the cards work.

## Done when 🔲
- ✅ decisions written
- ✅ packages checked: MCP Apps supported by our SDK v2 + mcp-handler, helper `@modelcontextprotocol/ext-apps` 2.0.4
- 🔲 cards visible in claude.ai with dev / prod data
- 🔲 hosts without MCP Apps still get a readable answer
- 🔲 `mcp-documentation.md` and `mcp-specs.md` updated
