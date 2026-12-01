# 032 · Code review against the React best practices skill

Review of the whole website (`src/app/[locale]`, `src/components`, the server code they call in `src/lib`) against
the `vercel-react-best-practices` skill (`.claude/skills/vercel-react-best-practices/`, 70 rules in 8 categories).
The API routes and the MCP server were only looked at where the website shares their code (`getEvents`, …).

# Status
- review of the whole site · done ✅
- 6 changes applied (below) · done ✅
- typecheck, 177 tests, lint, production build · done ✅
- runtime check: `/en/events?per_page=all`, `/fr/events`, an event's detail page · done ✅
- browser check of the mark buttons (heart / eye / thumbs, card ↔ overlay in sync, "Next" pop-up) · to do 🔲
- cross-request cache of the events list (recommendation 1) · open question 🔲

# Overview

The site was already in good shape on the CRITICAL categories:

| category (skill priority) | verdict |
|---|---|
| 1. Eliminating waterfalls | ✅ already good: `Promise.all` everywhere queries are independent, `<Suspense>` around every request-time part (Cache Components forces it) |
| 2. Bundle size | ✅ already good: no barrel files, no heavy client library, client components import small modules (`per-page.ts` exists exactly for that) |
| 3. Server-side performance | 🛠 **1 change** (session looked up twice per page) + 1 recommendation (cross-request cache) |
| 4. Client-side data fetching | ✅ nothing to do: no client fetching, data comes from Server Components |
| 5. Re-render optimization | 🛠 **2 changes** (mark buttons) |
| 6. Rendering performance | 🛠 **1 change** (`content-visibility` on the cards) |
| 7. JavaScript performance | 🛠 **2 changes** (`Intl` formatters, min date) |
| 8. Advanced patterns | ✅ nothing to do |

## The changes in one look

| # | rule | file(s) | what | gain |
|---|---|---|---|---|
| A | `server-cache-react` | `src/lib/login/session.ts` | the session is looked up once per request with `React.cache()` | one PostgreSQL query less on every `/events` page and detail page |
| B | `rerender-derived-state` | `src/components/marks/marks-context.tsx` | a small store + `useSyncExternalStore` instead of a context value that changes on every tap | a tap re-renders only the buttons of that event / artist, not all ~800 (up to ~3500 with "all") |
| C | `rerender-*` (hooks) | `src/components/marks/mark-buttons.tsx` | `startTransition` from React instead of an unused `useTransition()` per button | ~800 hooks fewer per page of 200 |
| D | `js-cache-function-results` | new `src/lib/intl-formats.ts`, `event-card.tsx`, `event-details.tsx` | `Intl.DateTimeFormat` / `NumberFormat` built once per (language, style), then reused | 888 formatter constructions fewer for the "all" list |
| E | `rendering-content-visibility` | `src/components/event-card.tsx` | `content-visibility: auto` on each card | the browser skips layout / paint of the cards off screen |
| F | `js-min-max-loop` | `src/lib/events/get-events.ts` | first date of an event with one loop, not copy + sort | small: ~900 sorts less per list |

# The changes in detail

## A · One session lookup per request (`server-cache-react`)

**Problem.** On `/events`, two parts of the page ask "who is logged in?" during the same render:
the top bar (`AccountButton` → `getSessionOrNull("auth")`) and the list (`getViewer()` → `getSessionOrNull("marks")`).
Better Auth's `getSession()` reads the `auth_sessions` row in PostgreSQL each time: two identical queries per page.

**Fix.** `React.cache()` memoizes a function **for one request**: the second call in the same render gets the
promise of the first.

```ts
// src/lib/login/session.ts
import { cache } from "react";

const loadSession = cache(async () => {
  const requestHeaders = await headers();
  return getAuth().api.getSession({ headers: requestHeaders });
});

export async function getSession() {
  return loadSession();
}

export async function getSessionOrNull(label: string) {
  await headers(); // still outside the try (build-time signal, see the comment in the file)
  try {
    return await loadSession();
  } catch (err) { /* log, return null */ }
}
```

**Good to know.**
- `cache()` is *not* a cross-request cache: the memo dies with the request, so one visitor never sees another's
  session. That's why it's safe for auth.
- It only works during a Server Component render. In a Server Action (`events/actions.ts`) or a route handler
  it simply calls the function: no harm, no gain.
- Use primitive arguments (or none, like here): `cache()` compares arguments with `Object.is`, so `getX({ id: 1 })`
  twice would be two cache misses (two different objects).

## B · Mark buttons: subscribe to your own slice (`rerender-derived-state`)

**Problem.** `MarksProvider` (task 028) kept the taps in a `useState` and passed `{ overrides, setEvent, … }` as the
context value. A tap → new `overrides` → new context value → React re-renders **every component that reads the
context**: the heart, the eye and the thumbs of *every* card (~4 per card: ~800 on a page of 200, ~3500 with
"all"), even though one event changed. The `useMemo` / `useCallback` in the old file couldn't help: the value
*did* change.

**Fix.** Keep the taps in a small store outside React; the context only passes the store (the same object for the
whole visit → it never triggers a render). Each button subscribes to **its slice** with `useSyncExternalStore`:

```tsx
function createMarksStore() {
  let overrides: Overrides = { events: {}, artists: {} };
  const listeners = new Set<() => void>();
  function update(next: Overrides) {
    overrides = next;
    for (const listener of listeners) listener();
  }
  return {
    subscribe(listener: () => void) { listeners.add(listener); return () => void listeners.delete(listener); },
    eventOverride: (id: string) => overrides.events[id],
    setEvent(id: string, change: Partial<EventMark>) {
      // only events[id] gets a new object; the other entries keep theirs
      update({ ...overrides, events: { ...overrides.events, [id]: { ...overrides.events[id], ...change } } });
    },
    // setArtist, setPageSeen: same idea
  };
}

export function useEventMark(id: string, initial: EventMark) {
  const store = useMarksStore();
  // React calls the 2nd argument after each update and re-renders ONLY if the result changed (Object.is)
  const override = useSyncExternalStore(store.subscribe, () => store.eventOverride(id), () => undefined);
  return [{ ...initial, ...override }, (change) => store.setEvent(id, change)];
}
```

- The 3rd argument of `useSyncExternalStore` is the value on the server and during hydration: `undefined`
  (nothing tapped yet), so the server HTML and the first client render match.
- The hooks keep the same names and return the same thing: `mark-buttons.tsx` and `next-button.tsx` didn't change.
- This is the pattern behind state libraries like Zustand, in ~40 lines and without a dependency.

## C · `startTransition` without the hook

**Problem.** `useSave()` in `mark-buttons.tsx` called `const [, startTransition] = useTransition()`: the `isPending`
value was thrown away. Each button still paid for a hook and its state.

**Fix.** React 19 exports a plain `startTransition` that accepts async functions too:

```ts
import { startTransition } from "react";
// …
startTransition(async () => {
  try { await save(); } catch (err) { undo(); }
});
```

Rule of thumb: `useTransition()` when the component **shows** the pending state (`next-button.tsx` does: "Saving…"),
`startTransition` otherwise.

## D · Reuse the `Intl` formatters (`js-cache-function-results`)

**Problem.** `new Intl.DateTimeFormat(…)` is expensive to build (it loads the locale data) and cheap to use. The card
built one per card, the overlay one per session and one per price line.

**Fix.** `src/lib/intl-formats.ts` builds each (language, style) formatter once per server process and keeps it in
a `Map`. The styles are named, so the option objects are written once:

```ts
const DATE_STYLES = {
  short: { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" },                // "Sat 28 Nov"
  long: { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" },   // "Saturday, 28 November 2026"
  range: { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" },                  // formatRange()
} as const satisfies Record<string, Intl.DateTimeFormatOptions>;

export function dateFormat(language: string, style: keyof typeof DATE_STYLES) {
  return cached(dateFormats, `${language}|${style}`, () => new Intl.DateTimeFormat(`${language}-BE`, DATE_STYLES[style]));
}

// event-card.tsx
const date = dateFormat(language, "short").format(utcNoon(first.date));
```

- Module-level state on the server is fine **here** because a formatter holds no request or user data (the skill's
  `server-no-shared-module-state` rule is about *request* data in module variables).
- The map is capped at 100 entries: the language comes from the URL, a stream of odd values must not grow it forever.
- `utcNoon()` moved there too (it was defined twice).

## E · `content-visibility` on the cards (`rendering-content-visibility`)

With `per_page=all` the list has ~888 cards. Two CSS properties on the card's `<li>` (Tailwind arbitrary properties):

```tsx
className="… [content-visibility:auto] [contain-intrinsic-size:auto_122px] …"
```

- `content-visibility: auto`: the browser skips layout and paint of the cards that are off screen, and does it
  when they scroll into view.
- `contain-intrinsic-size: auto 122px`: the height assumed for a card not drawn yet (96 px image + padding +
  border), so the scrollbar is about right; `auto` = once drawn, the browser remembers the real height.
- Find in page (⌘F) still finds text in the skipped cards.

## F · Smallest date in one loop (`js-min-max-loop`)

`getEvents()` sorted a copy of each event's dates to take the first (~900 events per list):

```ts
// before
const firstDay = sessionRows.map((s) => s.date).sort()[0] ?? "9999-12-31";
// after
let firstDay = "9999-12-31";
for (const s of sessionRows) if (s.date < firstDay) firstDay = s.date;
```

Small gain; the rule matters more when the arrays are large.

# Checked and already fine (no change)

- **Waterfalls** (`async-parallel`, `server-parallel-fetching`): `EventsList` runs `getEvents`, `getVenues` and
  `getViewer` in one `Promise.all`; the detail page / overlay run `getEvent` and `getViewer` together; the footer
  runs its 3 calls together. `getViewer()` (session → then marks) and `queryEvents()` (events → then their sessions)
  are real dependencies.
- **Suspense** (`async-suspense-boundaries`): every request-time part is behind `<Suspense>`, the static shell
  (header, title, filters' place) shows at once.
- **Server Actions** (`server-auth-actions`): each action in `events/actions.ts` checks the session and validates
  its arguments with zod.
- **Serialization** (`server-serialization`): the cards pass small props to the client buttons (`initial` mark per
  event, not the user's whole `marks`); `Pagination` passes only the current page's marks.
- **Bundle**: no barrel files; `LanguageSwitcher` / `LoginButton` read `window.location` at click time
  (`rerender-defer-reads`), which also keeps the header static.
- **Static I/O** (`server-hoist-static-io`): fonts are created at module level in the layout.
- **Conditional rendering** (`rendering-conditional-render`): no `{count && …}` that could print a `0`.
- **Effects**: `EventFilters` syncs from the URL with a primitive dependency (`key = JSON.stringify(current)`,
  `rerender-dependencies`); it must stay an effect because it reads `document.activeElement`.

# Recommendations not applied

1. **Cache the events list across requests** (`server-cache-lru`, the biggest remaining gain). Each `/events`
   request reads every current event + all their sessions (~900 events) and the venue list from PostgreSQL, although
   the data only changes when n8n imports (`POST /api/events/fetch`). With Cache Components this would be
   `"use cache"` + `cacheTag("events")` on `getEvents` / `getVenues` / `getLastImport`, and `revalidateTag("events")`
   at the end of the import. Not done: it changes *when* new data appears, and that is a decision for you
   (open question).
2. **Start `getViewer()` before awaiting `params`** on the detail page and overlay (`async-api-routes`): `params`
   resolves at once, the gain would be ~0. Not worth the less readable code.
3. **`CopyButton`'s 2 s timer** isn't cleared on unmount: harmless with React 18+ (setState after unmount is a no-op).

# How it was verified
- `npx tsc --noEmit` ✅, `npm test` (177 tests) ✅, `npx eslint src` ✅, `npm run build` ✅ (all pages still partial
  prerender ◐ with Cache Components)
- dev server: `/en/events?per_page=all` → 200, cards show "Tue, 1 Dec"; `/fr/events` → "mar. 1 déc."; a detail page
  → "Tuesday, 1 December 2026" (same output as before the change) ✅
- 🔲 in a browser, logged in: tap the heart / eye / thumbs on a card, open its overlay (same state), tap there,
  close it (the card follows); "Next" → "yes" grays the page's cards
