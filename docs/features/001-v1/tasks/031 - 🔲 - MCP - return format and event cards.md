# 031 · MCP: return format and event cards

> Follows tasks 025–026 (the tools exist). Spec: `docs/features/001-v1/specs/mcp-specs.md`.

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

What only a real host can show 🔲: that claude.ai renders the cards from our server, that the venue images load
under the CSP, and how `app.openLink` opens links there. claude.ai can't reach `localhost`: this check waits for the
deploy (prod URL).

## How it was built (2026-12-01)

### Files
| File | Role |
|---|---|
| `src/app/api/mcp/route.ts` | `registerAppTool` for `search_events` / `get_event`, `registerAppResource` for the page, `structuredContent`, format hints in `instructions` |
| `src/lib/mcp/search-events.ts` · `get-event.ts` | add `thumbnail` (small image, else big) / `image` (big, else small) |
| `src/lib/mcp/image-origins.ts` | the CSP image origins, read from the database |
| `src/lib/mcp/ui/event-cards.page.ts` | the page's code: runs in the browser, in the host's iframe |
| `scripts/build-mcp-ui.mjs` | `npm run mcp:ui` (and `prebuild`): esbuild bundles the page + CSS into one HTML string |
| `src/lib/mcp/ui/event-cards.generated.ts` | that string, `EVENT_CARDS_HTML` (generated, committed, ignored by ESLint) |
| `route.test.ts`, `image-origins.test.ts`, the tools' tests | `_meta.ui`, the resource + CSP, `structuredContent`, the image fields |

Packages added: `@modelcontextprotocol/ext-apps` 2.0.4 and its peer `@modelcontextprotocol/client` 2.4.0;
`esbuild` (dev, it was already there through drizzle-kit / vitest, now explicit).

### 1. The tools point to the page
`registerAppTool` is `server.registerTool` + `_meta.ui.resourceUri` (it also writes the older key
`"ui/resourceUri"` for hosts of the first MCP Apps draft):
```ts
const CARDS_URI = "ui://bel-events/event-cards.html";

registerAppTool(server, "search_events", {
  title: "Search events", description: "…", inputSchema: searchEventsInput,
  annotations: { readOnlyHint: true, openWorldHint: false },
  _meta: { ui: { resourceUri: CARDS_URI } },
}, async (args) => run("search_events", args, () => searchEvents(args), { cards: true }));
```

### 2. The result carries the data twice
`run()` got an option: with `cards`, the same object goes in `structuredContent` (for the page). `list_venues`
has no card, so no `structuredContent`:
```ts
return { content: [{ type: "text", text: JSON.stringify(data) }], ...(cards && { structuredContent: data }) };
```

### 3. The page is a resource, with its CSP read from the database
Venue images come from many domains (the venues' sites, CloudFront, `dam.beatvenues.be`…). A fixed list would break
at every new venue, so the origins are read from the `events` table when the host reads the resource:
```ts
// image-origins.ts: "https://host" of every thumbnail / image, in SQL
const origin = sql`substring(${events.thumbnail} from '^https?://[^/?#]+')`;

// route.ts
registerAppResource(server, "event-cards", CARDS_URI, { description: "…" }, async () => ({
  contents: [{
    uri: CARDS_URI, mimeType: RESOURCE_MIME_TYPE, text: EVENT_CARDS_HTML,
    _meta: { ui: { csp: { resourceDomains: await imageOrigins() }, prefersBorder: false } },
  }],
}));
```

### 4. One self-contained HTML page, built by esbuild
The host shows the page in a sandboxed iframe that can't load our server's files, so every script and style is
inside the HTML. The page is written in TypeScript (`event-cards.page.ts`) and imports `App` normally;
`scripts/build-mcp-ui.mjs` bundles it with esbuild (`format: "esm"`, minified) into
`<script type="module">…</script>`, adds the CSS, and writes the whole page as a string in
`event-cards.generated.ts`. Why not read `app-with-deps.js` from `node_modules` at runtime: Next.js's standalone
output only copies the files the code imports, a file read by path would be missing in the Docker image.

The page itself, in short:
```ts
const app = new App({ name: "bel-events cards", version: "1.0.0" });
app.ontoolinput = () => (root.innerHTML = `<p class="note">Searching events…</p>`);
app.ontoolresult = (result) => {
  const data = result.structuredContent;
  if (Array.isArray(data.events)) renderList(data.events, data.total); // search_events → small cards
  else if (Array.isArray(data.sessions)) renderOne(data);             // get_event → one big card
};
// links open through the host: the sandbox may block target=_blank
root.addEventListener("click", (e) => { …; app.openLink({ url }); });
await app.connect();
applyContext(app.getHostContext()); // theme, CSS variables, fonts, locale (decision 4)
```
- every value is escaped (`esc()`), and only `http(s)` URLs become links or images: the data is scraped
- dates in Belgian time (`Europe/Brussels`), in the host's locale: `Tue 1 Dec, 19:00–22:30`, an exhibition
  `Fri 15 Jan → Fri 30 Apr`
- colours, fonts, radii: the host's CSS variables (`--color-text-primary`, `--font-sans`…) with fallbacks

Size: ~650 KB, because `App` brings the MCP client SDK and zod (with its locales). The host reads the resource once
per page load, not per call; a hand-written `postMessage` version (~5 KB) is possible later if it matters.

### 5. Format hints (level 1)
The server `instructions` now end with: *"If the host shows search_events / get_event results as event cards, don't
repeat every event: comment on them (highlights, sold out, what fits the request). Otherwise list each event on one
line as: **title** · date and time · venue (city) · url."*

### Checks done
- tests: `_meta.ui` on the two tools (not on `list_venues`), `resources/read` (MIME type, page, CSP from the
  fixtures), `structuredContent` = the JSON text, `thumbnail` / `image`; `npm test` ✅, lint ✅, `npm run build` ✅
- the page in a local test host (the ext-apps `AppBridge` in headless Chrome, with dev data): the grid of small
  cards in light and dark, the big card with sessions, statuses, prices and the ticket link ✅
- a host without MCP Apps (Claude Code, `claude -p` against the dev server): the answer follows the one-line format
  (`**SLIFT** · Fri 4 Dec, doors 19:00 · Ancienne Belgique, main hall (Brussels) · https://…`) ✅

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
- ✅ built: `structuredContent`, `thumbnail` / `image`, the cards page (resource + CSP), format hints; tests
- ✅ cards checked in a local test host (light, dark, list, one event)
- 🔲 cards visible in claude.ai with prod data (after the deploy: claude.ai can't reach `localhost`)
- ✅ hosts without MCP Apps still get a readable answer (Claude Code, one-line format)
- ✅ `mcp-documentation.md` and `mcp-specs.md` updated
