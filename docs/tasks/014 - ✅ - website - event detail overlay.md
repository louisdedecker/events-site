# 014 - ✅ - website - event detail overlay

## Why
The ⓘ button on a card (added just before this task) opened a `<dialog>` whose content was already inside the list's
HTML: every card on the page carried its full details, whether you tapped ⓘ or not. Wanted instead:
- tapping ⓘ **loads that one event from PostgreSQL**, at that moment
- the details show **in an overlay above the list**; the list stays where it was (same filters, page, scroll)

## What
| how you get there                           | what you see                                            |
|---------------------------------------------|---------------------------------------------------------|
| tap ⓘ on `/events`                          | overlay above the list, URL becomes `/events/<id>`      |
| Back button, Escape, ×, click on backdrop   | overlay closes, URL is `/events?…` again                |
| open / refresh / share `/events/<id>`       | a normal full page with the same details + "← All events" |

`<id>` is the event id from the database, URL-encoded: `ab:12345` → `/events/ab%3A12345`.
The language of the list travels along: `/events/ab%3A12345?language=fr`.

## How it works: intercepting routes + parallel routes
These are two Next.js App Router features made for exactly this "photo in a feed" pattern
(docs: `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/intercepting-routes.md` and
`parallel-routes.md`).

```
src/app/events/
├── layout.tsx                 NEW  renders {children} and {modal} side by side
├── page.tsx                        the list (unchanged)
├── [id]/page.tsx              NEW  the full detail page (direct visit, refresh)
└── @modal/                    NEW  a "slot": a second page rendered in the same layout
    ├── default.tsx                 → null: no overlay when nothing matches
    └── (.)[id]/page.tsx            → intercepts /events/<id> during client navigation: the overlay
```

### 1. A slot: `@modal`
A folder starting with `@` is a **slot**, not a URL segment. Its page is passed to the parent layout as a prop
with the same name, next to `children`:
```tsx
// src/app/events/layout.tsx
export default function EventsLayout({ children, modal }: LayoutProps<"/events">) {
  return (<>{children}{modal}</>);
}
```
When you tap ⓘ, `children` **keeps showing the list** (Next.js remembers each slot's active page during a
client-side navigation) and only `modal` changes. That's why the list doesn't reload or lose its scroll position.

### 2. Intercepting: `(.)[id]`
`(.)` means "intercept the segment `[id]` at the same level" (`@modal` doesn't count as a level).
- **soft navigation** (a `<Link>` click inside the app): Next.js renders `@modal/(.)[id]/page.tsx` → overlay
- **hard navigation** (typed URL, refresh, shared link): no interception, Next.js renders `[id]/page.tsx` → full
  page, and `@modal/default.tsx` (null) for the slot

### 3. The data: one event from PostgreSQL
`getEvents()` already does all the work (best translation in the asked language, sessions, mapping to `Event`).
One optional filter is added to the same query instead of writing a second one:
```ts
// src/lib/events/query.ts
export interface EventQueryOptions { language: string; venue?: string; id?: string }
…
opts.id ? eq(events.id, opts.id) : undefined,

// src/lib/events/get-events.ts
export async function getEvent(id: string, language: string): Promise<Event | null> {
  return (await getEvents({ id, language }))[0] ?? null;
}
```
Both pages call `getEvent()` and `notFound()` when it returns null (the "not found" page is shown, but the HTTP
status stays `200`: with streaming, the status is sent before the database answers; Next.js adds a
`noindex` meta tag instead). Only **current** events are found (the same
"seen by the latest import" rule as the list), so an old link to an event that left the venue's site shows a 404.

### 4. The overlay component (`src/components/event-modal.tsx`, client)
Replaces `info-dialog.tsx`. Still the native `<dialog>`, but now it is opened when the route mounts and **closing it
means going back** in the browser history:
```tsx
"use client";
export function EventModal({ title, children }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  useEffect(() => { ref.current?.showModal(); }, []);           // open as soon as the route renders
  return (
    <dialog ref={ref} onClose={() => router.back()} …>          // Escape, ×, backdrop all end up in "close"
      …{children}
    </dialog>
  );
}
```
One exit path (the dialog's `close` event → `router.back()`) keeps the URL and the screen in sync.

**Two gotchas found while testing in a browser** (the final code handles both):
- **Browser Back left an invisible modal behind.** With Cache Components, Next.js doesn't unmount the page you
  leave; it *hides* it (React `<Activity>`), so it can be shown again instantly. A modal `<dialog>` that stays
  `open` keeps the rest of the page inert. Fix: the effect's **cleanup** (which runs when the route is hidden)
  closes the dialog, with a `hidden` ref so that this close doesn't call `router.back()` a second time.
- **Back went back twice in dev.** React Strict Mode (dev only) runs every effect as mount → cleanup → mount.
  `close()` fires its `close` event *later* (asynchronously), after the second mount reopened the dialog, so
  `onClose` ran with `hidden = false`. Fix: ignore a `close` event when the dialog is open again:
  ```tsx
  onClose={(e) => !hidden.current && !e.currentTarget.open && router.back()}
  ```

### 5. The ⓘ button becomes a link
```tsx
<Link href={`/events/${encodeURIComponent(event.id)}?language=${language}`} scroll={false} prefetch={false}>
```
- `scroll={false}`: don't jump to the top of the page when the overlay opens
- `prefetch={false}`: this project has `partialPrefetching` on; without this, every ⓘ visible on screen would be
  prefetched = up to 100 database queries per page view. Now the query runs only on tap.

### 6. Cache Components and `<Suspense>`
`cacheComponents: true` (next.config.ts) requires request data (`params`, `searchParams`) to be read inside
`<Suspense>`. In the overlay that's a feature: the dialog opens instantly with "Loading…" and the details stream
in as soon as PostgreSQL answers.

## Also changed
- `src/components/info-dialog.tsx` removed (replaced by `event-modal.tsx`)
- `event-filters.tsx`: the **Reset** link stays a plain `<a>` (lint exception). With the new `/events/[id]` route,
  ESLint wants `<Link>`, but a client-side navigation would keep the form mounted and its `defaultValue` inputs
  would keep showing the old filters.

## Verified
- unit tests: `eventDetailHref`, `decodeId`, `detailParams`
- in Chrome (Playwright script): tap ⓘ → overlay with the list behind it and URL `/events/<id>`; Escape, backdrop
  click and Back each close it and return to `/events?…`; reopening works; direct visit → full page; unknown id → not found

## Trade-offs
- The detail content is no longer in the list's HTML: lighter list, but one small request per tap.
- `GET /api/events` is unchanged (no `id` parameter); the `id` option is internal to `getEvents()`.
