# 00011 - setup website: display items

> **Status: done on 2026-11-28.** See "How it went" at the bottom for what differs from the plan.
> Depends on task 00006 (`getEvents()` exists and reads PostgreSQL) and on at least one import (task 00005), so the
> tables have data.

> **Note on "GraphQL":** the request said "lists events from graphql". This project has **no GraphQL API**: the data
> is in PostgreSQL and is read through `getEvents()` (the same function behind the REST endpoint `GET /api/events`,
> decision D5). This plan uses that. If you really want a GraphQL layer, that's a separate task (see "Open questions").

## High-level overview

A very basic **public** page at **`/events`** (D2: `/events` is the website, `/api/...` is the API) that shows the
current events as a list of cards, with three filters:

- **category** (concert, movie, theatre, …): a dropdown
- **venue** (Ancienne Belgique, Botanique, …): a dropdown filled from the `venues` table
- **search**: a text box, matched against title, subtitle, description and tags

No login, no likes, no YouTube button yet (see "Not in this task").

The filters live in the **URL query string**, exactly like the API:

```
/events                                   → all events, English
/events?category=concert                  → only concerts
/events?venue=ab&q=jazz                   → Ancienne Belgique, "jazz" somewhere in the text
/events?category=movie&language=fr        → movies, French texts (fallback en → fr → nl per event)
```

Why the URL? The page stays a **Server Component** (rendered on the server, no client-side state), a filtered list can
be bookmarked or shared, the browser's back button works, and the filter form is a plain HTML `<form method="get">`
that works **without any JavaScript**.

```
 browser: GET /events?category=concert&q=jazz
     │
     ▼
 src/app/events/page.tsx  (Server Component)
     │  1. read + sanitise searchParams           (params.ts: parseLanguage, parseCategory, parseSearch, sanitize)
     │  2. getEvents({ language, venue })         (existing, task 00006)  ──▶ PostgreSQL
     │  3. filterEvents(events, { category, q })  (new, pure function, unit tested)
     │  4. getVenues()                            (new, for the venue dropdown) ──▶ PostgreSQL
     ▼
 HTML: <EventFilters/> form + list of <EventCard/>
```

The page calls `getEvents()` **directly**, it doesn't `fetch("/api/events")`: the page and the API are in the same
Next.js app, so an HTTP round trip to ourselves would only add latency (this was already the plan in `get-events.ts`).

---

## The decisions in this plan

1. **Server Component + URL filters, no client component.** Simplest thing that works. Later (when we add like
   buttons) we'll add small client components; the list itself can stay server-rendered.
2. **Category and search are filtered in TypeScript, after `getEvents()`**, not in SQL. Reasons:
   - The search must look at the **translation that is shown**. In SQL, a `WHERE title ILIKE …` on
     `event_translations` would run *before* `DISTINCT ON` picks the best language, so it could pick the "wrong"
     translation just because it matches.
   - We have a few hundred current events: filtering an array of that size takes microseconds.
   - A pure function `filterEvents()` is trivial to unit test (no database).

   If the data grows to tens of thousands of events, we move it to SQL (full-text search, `pg_trgm`). Not now.
3. **Search ignores case and accents**: `"theatre"` finds `"Théâtre"`, `"bjork"` finds `"Björk"`. Done with
   `normalize("NFD")` (splits `é` into `e` + an accent mark) and removing the accent marks.
4. **The API gets the same filters for free**: `GET /api/events` also accepts `category` and `q`, using the same
   `parseCategory` / `parseSearch` / `filterEvents`. One rule, two places that use it.
5. **`/` redirects to `/events`**, so the root URL isn't the Next.js placeholder page any more.
6. **Images with a plain `<img>`**, not `next/image`: `next/image` needs every image domain (one per venue) listed
   in `next.config.ts` under `images.remotePatterns`. For a basic page, `<img loading="lazy">` is enough. We disable
   the matching ESLint rule on that line with a comment explaining why.
7. **Cache Components** (`cacheComponents: true` in `next.config.ts`): reading `searchParams` makes the page dynamic.
   Next 16 then **requires** that part to be inside a `<Suspense>` boundary, otherwise the build fails with
   *"Uncached data was accessed outside of `<Suspense>`"*. So the page is a static shell (title, layout) + a
   `<Suspense>` around the part that reads the query string and the database.

---

## Implementation, step by step (with sample code)

### Step 1: parse the new query parameters (`src/lib/events/params.ts`)

Same style as the existing `parseLanguage()`: never trust the URL, fall back to "no filter".

```ts
import { eventCategory } from "@/db/schema";
import type { EventCategory } from "@/types/events-entities";

/** `category`: one of the enum values, otherwise undefined (= all categories). */
export function parseCategory(params: URLSearchParams): EventCategory | undefined {
  const value = sanitize(params.get("category"));
  return (eventCategory.enumValues as readonly string[]).includes(value ?? "")
    ? (value as EventCategory)
    : undefined;
}

/** `q`: free text, trimmed, max 100 characters. Empty → undefined. */
export function parseSearch(params: URLSearchParams): string | undefined {
  const q = params.get("q")?.trim().slice(0, 100);
  return q || undefined;
}
```

`eventCategory.enumValues` is the list Drizzle already knows from `schema.ts`: we don't repeat the categories.

Tests in `params.test.ts`: `?category=concert` → `"concert"`, `?category=CONCERT` → `"concert"`,
`?category=nope` → `undefined`, `?q=%20%20` → `undefined`, a 500-character `q` is cut to 100.

### Step 2: the filter function (`src/lib/events/filter-events.ts`, new)

```ts
import type { Event, EventCategory } from "@/types/events-entities";

export interface EventFilters {
  category?: EventCategory;
  q?: string;
}

/** Lowercase, without accents: "Théâtre" → "theatre". */
export function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

export function filterEvents(events: Event[], { category, q }: EventFilters): Event[] {
  const words = q ? fold(q).split(/\s+/).filter(Boolean) : [];
  return events.filter((e) => {
    if (category && e.category !== category) return false;
    if (words.length === 0) return true;
    const haystack = fold([e.title, e.subtitle, e.description, ...(e.tags ?? [])].filter(Boolean).join(" "));
    return words.every((w) => haystack.includes(w)); // every word must appear, in any order
  });
}
```

`"jazz brussels"` → both words must appear somewhere (AND), which is what people expect from a search box.

Tests in `filter-events.test.ts` (plain objects, no database): category filter, accent-insensitive match, two words
in any order, no filters → same array.

### Step 3: list the venues (`src/lib/venues/get-venues.ts`, new)

```ts
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { venues } from "@/db/schema";

/** For the venue dropdown: code + display name, sorted by name. */
export async function getVenues() {
  return db.select({ code: venues.code, name: venues.name }).from(venues).orderBy(asc(venues.name));
}
```

Drizzle infers the return type: `Promise<{ code: string; name: string }[]>`.

### Step 4: use the filters in the API too (`src/app/api/events/route.ts`)

```ts
const category = parseCategory(params);
const q = parseSearch(params);
const events = filterEvents(await getEvents({ language, venue }), { category, q });
```

Add route tests for `?category=` and `?q=`.

### Step 5: the event card (`src/components/event-card.tsx`, new)

A Server Component (no `"use client"`): just markup.

```tsx
import type { Event } from "@/types/events-entities";

export function EventCard({ event, language }: { event: Event; language: string }) {
  const first = event.sessions[0];
  const date = new Intl.DateTimeFormat(`${language}-BE`, { weekday: "short", day: "numeric", month: "short" })
    .format(new Date(first.date));
  const more = event.sessions.length > 1 ? ` (+${event.sessions.length - 1} dates)` : "";

  return (
    <li className="flex gap-4 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
      {event.thumbnail ?? event.image ? (
        // next/image would need every venue's image domain in next.config.ts (task 00011, decision 6)
        // eslint-disable-next-line @next/next/no-img-element
        <img src={event.thumbnail ?? event.image} alt="" loading="lazy" className="h-24 w-24 rounded object-cover" />
      ) : (
        <div className="h-24 w-24 rounded bg-zinc-100 dark:bg-zinc-900" />
      )}
      <div className="min-w-0">
        <p className="text-sm text-zinc-500">{date}{more} · {event.category}</p>
        <h2 className="font-semibold">
          <a href={event.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
            {event.title}
          </a>
        </h2>
        {event.subtitle && <p className="text-sm">{event.subtitle}</p>}
        <p className="text-sm text-zinc-500">{event.location.venue}, {event.location.city}</p>
      </div>
    </li>
  );
}
```

`alt=""`: the image is decorative, the title next to it already says what it is (screen readers skip it).

### Step 6: the filter form (`src/components/event-filters.tsx`, new)

A plain `<form method="get">`: submitting it makes the browser load `/events?category=…&venue=…&q=…`. The
`defaultValue`s show the current filters.

```tsx
import { eventCategory } from "@/db/schema";

interface Props {
  venues: { code: string; name: string }[];
  current: { category?: string; venue?: string; q?: string; language: string };
}

export function EventFilters({ venues, current }: Props) {
  return (
    <form method="get" action="/events" className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col text-sm">
        Search
        <input type="search" name="q" defaultValue={current.q} className="rounded border px-2 py-1" />
      </label>
      <label className="flex flex-col text-sm">
        Category
        <select name="category" defaultValue={current.category ?? ""} className="rounded border px-2 py-1">
          <option value="">All</option>
          {eventCategory.enumValues.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </label>
      <label className="flex flex-col text-sm">
        Venue
        <select name="venue" defaultValue={current.venue ?? ""} className="rounded border px-2 py-1">
          <option value="">All</option>
          {venues.map((v) => <option key={v.code} value={v.code}>{v.name}</option>)}
        </select>
      </label>
      <label className="flex flex-col text-sm">
        Language
        <select name="language" defaultValue={current.language} className="rounded border px-2 py-1">
          <option value="en">EN</option><option value="fr">FR</option><option value="nl">NL</option>
        </select>
      </label>
      <button type="submit" className="rounded bg-zinc-900 px-3 py-1 text-white dark:bg-zinc-100 dark:text-black">
        Filter
      </button>
      <a href="/events" className="text-sm underline">Reset</a>
    </form>
  );
}
```

Empty values (`?category=&venue=`) are fine: `parseCategory` and `sanitize` turn `""` into `undefined` (= all).

### Step 7: the page (`src/app/events/page.tsx`, new)

```tsx
import { Suspense } from "react";
import { EventCard } from "@/components/event-card";
import { EventFilters } from "@/components/event-filters";
import { filterEvents } from "@/lib/events/filter-events";
import { getEvents } from "@/lib/events/get-events";
import { parseCategory, parseLanguage, parseSearch, sanitize } from "@/lib/events/params";
import { getVenues } from "@/lib/venues/get-venues";

export const metadata = { title: "Events" };

// Static shell: rendered once, served instantly. The <Suspense> part is rendered per request (decision 7).
export default function EventsPage({ searchParams }: PageProps<"/events">) {
  return (
    <main className="mx-auto w-full max-w-3xl p-6">
      <h1 className="mb-4 text-2xl font-semibold">Events</h1>
      <Suspense fallback={<p>Loading events…</p>}>
        <EventsList searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function EventsList({ searchParams }: { searchParams: PageProps<"/events">["searchParams"] }) {
  // searchParams is a Promise in Next 15+; values can be string | string[] → URLSearchParams handles both
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    for (const v of [value ?? []].flat()) params.append(key, v);
  }
  const language = parseLanguage(params);
  const venue = sanitize(params.get("venue"));
  const category = parseCategory(params);
  const q = parseSearch(params);

  // the two queries are independent: run them at the same time
  const [all, venues] = await Promise.all([getEvents({ language, venue }), getVenues()]);
  const events = filterEvents(all, { category, q });

  return (
    <>
      <EventFilters venues={venues} current={{ category, venue, q, language }} />
      <p className="my-4 text-sm text-zinc-500">{events.length} events</p>
      {events.length === 0 ? (
        <p>No events match these filters.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {events.map((e) => <EventCard key={e.id} event={e} language={language} />)}
        </ul>
      )}
    </>
  );
}
```

`PageProps<"/events">` is a **global type generated by Next** (`next typegen`, already in `npm run typecheck`), like
the `LayoutProps<"/">` already used in `layout.tsx`.

**Errors:** if PostgreSQL is down, `getEvents()` throws. We add `src/app/events/error.tsx` (a client component Next
shows instead of the page when it throws) with "Events are unavailable right now, try again later." and a retry button.

### Step 8: `/` → `/events`, and the page title

`src/app/page.tsx` becomes:

```tsx
import { redirect } from "next/navigation";

export default function Home() {
  redirect("/events");
}
```

And in `layout.tsx`: `title: "bel-events"` instead of "Create Next App" (the final name is in
`LATER - project name.md`). Delete the unused `public/next.svg` / `public/vercel.svg` if nothing else uses them.

### Step 9: check it

1. `npm test`, `npm run typecheck`, `npm run lint`: green.
2. `npm run db:up`, `npm run dev`, open <http://localhost:3000>: redirected to `/events`, cards visible.
3. Try: each category, each venue, a search with an accent (`theatre`), a search with no result, Reset, the language
   dropdown, the browser back button.
4. Disable JavaScript in the browser: the filters still work (it's a plain form).
5. `npm run build && npm start`: the build must pass (this is where a missing `<Suspense>` would show up).

---

## Files

| File | New / changed | What |
|------|---------------|------|
| `src/lib/events/params.ts` (+ test) | changed | `parseCategory`, `parseSearch` |
| `src/lib/events/filter-events.ts` (+ test) | new | `filterEvents`, `fold` |
| `src/lib/venues/get-venues.ts` | new | venue list for the dropdown |
| `src/app/api/events/route.ts` (+ test) | changed | accepts `category` and `q` too |
| `src/components/event-card.tsx` | new | one event |
| `src/components/event-filters.tsx` | new | the filter form |
| `src/app/events/page.tsx` | new | the page |
| `src/app/events/error.tsx` | new | shown when the database is unreachable |
| `src/app/page.tsx`, `src/app/layout.tsx` | changed | redirect, title |

## Not in this task (later)

- YouTube play button on concert cards (search on the event title), see `documentation/specs/website-specs.md`
- authentication, like / dislike / will attend
- date filter (`dateFrom` / `dateTo`, already in the `EventQuery` type), city filter
- auto-apply filters on change (small client component) instead of a "Filter" button
- pagination (only needed if the list gets long), a detail page per event, a real design

## Open questions

1. **GraphQL:** did you mean the existing data (PostgreSQL via `getEvents()`, as planned here), or do you want a
   GraphQL API? A GraphQL endpoint (e.g. `/api/graphql` with GraphQL Yoga) is possible, but it would be a second API
   next to the REST one, for the same data; I'd only add it if a client needs it.
2. **Default language** of the page: `en` (like the API), or detect it from the browser (`Accept-Language`)?

---

## How it went (2026-11-28)

Built as planned (steps 1–8). Checks (step 9): `npm test` (57 tests), `typecheck`, `lint` and `npm run build` are
green. The build output shows `◐ /events` (**Partial Prerender**): the static shell is prerendered, the
`<Suspense>` part is streamed per request, which is decision 7 working. Against the dev database (888 events,
9 venues): `/` redirects (307) to `/events`, each filter narrows the list, `?q=theatre` finds `théâtre`,
`Théâtre` and `amphithéâtres`, a nonsense search shows "No events match these filters.", and
`?category=&venue=&q=` (an empty form submit) shows everything.

Small differences from the sample code:

- **Date on the card**: `new Date("2026-12-03")` is midnight **UTC**, which a server in a time zone west of UTC
  would show as the day before. The card parses `${date}T12:00:00Z` and formats with `timeZone: "UTC"`, so the day
  never shifts. It also shows the start time when known (`Wed 3 Dec 20:00`).
- **Page title**: `layout.tsx` uses a title template, `{ default: "bel-events", template: "%s · bel-events" }`, so
  `/events` is titled "Events · bel-events".
- `filterEvents()` returns the **same array** (no copy) when there's no filter.
- Only `public/next.svg` and `public/vercel.svg` were deleted (as planned); `file.svg`, `globe.svg`, `window.svg`
  are also unused create-next-app leftovers and can go whenever.

Open questions above are still open; the page defaults to `en`, like the API. Not checked by hand here: the
browser-only items of step 9 (back button, JavaScript disabled); they follow from the plain `<form method="get">`.

