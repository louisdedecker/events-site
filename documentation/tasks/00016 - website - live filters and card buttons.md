# 00016 - website - live filters and card buttons

## Why
- Filter bar: one line, no "Filter" button. The filters apply by themselves.
- Card: title first, then the date; Play and info stacked on the right.
- "info doesn't work" and dropdown options that show no events.

## What
| part                | behaviour                                                                                   |
|---------------------|---------------------------------------------------------------------------------------------|
| search              | applies **1 s after the last key press** (debounce), or at once on Enter; an ✕ inside clears it |
| dropdowns           | apply as soon as you pick a value                                                           |
| ✕ at the far right  | resets every filter                                                                         |
| layout              | one line from 640 px wide; on a phone the search has its own row, the dropdowns the next    |
| category dropdown   | only the categories that have events (in the chosen venue), plus the selected one           |
| venue dropdown      | only venues with at least one current event                                                 |
| card                | title, date · category, venue; Play (concerts) and **info** stacked on the right, same width |

## 1. The filter bar becomes a Client Component (`src/components/event-filters.tsx`)
Before, it was a plain `<form method="get">`: submitting it reloaded the page. Now it keeps the values in React state
and **navigates on the client** when something changes:
```tsx
function apply(next: FilterValues) {
  clearTimeout(timer.current);                         // a pending search is now applied anyway
  setValues(next);
  router.push(filtersHref(next), { scroll: false });   // /events?q=…&category=…
}
function onSearchChange(q: string) {
  const next = { ...values, q };
  setValues(next);
  clearTimeout(timer.current);                         // every key press restarts the wait
  timer.current = setTimeout(() => apply(next), 1000); // → "debounce": runs once, 1 s after the LAST key
}
```
(*Debounce* = wait until the input is quiet. *Throttle* = run at most once every N ms, even while typing.
For "search when the user stops typing" debounce is the right one.)

- A client navigation doesn't remount the bar, so **the search keeps its focus** while the list below refreshes.
- Browser Back / Forward changes the URL without the bar: an effect copies the page's real filters back into
  the state (but not the search text while you are typing in it).
- `filtersHref()` (`src/lib/events/filters-href.ts`, unit tested) builds the URL: empty values and defaults
  (`language=en`, `per_page=100`) are left out, `page` is dropped (new filters = page 1).
- The search is `type="text"` + `inputMode="search"`: a `type="search"` gets the browser's own ✕ next to ours.

## 2. Options that show nothing
The category dropdown listed **the whole `event_category` enum** from the schema. `movie` and `exhibition` have no
events, so picking them showed an empty list. (It was not the earlier import: every venue has current events.)
Nothing to delete at import time: the enum is also the API's contract. Instead the dropdowns are **derived from
the data on every request**, so they follow every import by themselves:
```ts
// src/lib/events/categories.ts — categories present in the loaded events, in enum order, + the selected one
export function categoriesOf(events, selected?) {
  const found = new Set(events.map((e) => e.category));
  if (selected) found.add(selected);
  return eventCategory.enumValues.filter((c) => found.has(c));
}
```
```ts
// src/lib/venues/get-venues.ts — WHERE EXISTS (a current event of this venue)
.where(exists(db.select({ one: sql`1` }).from(events)
  .where(and(eq(events.venueCode, venues.code), gte(events.lastSeenAt, latestImport)))))
```
The page already loads the events of the chosen venue, so `categoriesOf(all, category)` costs no extra query.

## 3. "info doesn't work": the page never hydrated
The dev server log said:
```
⚠ Blocked cross-origin request to Next.js dev resource /_next/hmr from "10.0.0.31".
```
The site was opened via the Mac's LAN address (`http://10.0.0.31:3000`, e.g. from a phone). Since Next.js 15,
`next dev` only serves its dev scripts to `localhost` unless the address is allowed. Without them **React never
hydrates**: no JavaScript runs. So ⓘ used to act as a plain link (full page, Back reloads the list: the bug of
task 00015), and as a `<button>` it did nothing at all. Fix in `next.config.ts`:
```ts
allowedDevOrigins: ["10.0.0.31"],   // dev only; restart `npm run dev` after changing it
```
Production (`next build` / Coolify) is not affected by this setting.

A second dev-only issue: after a day of hot reloads, the running dev server answered 404 for every `/events/<id>`
(the rows exist in PostgreSQL; a fresh `next build` + `next start` serves them fine). Restarting `npm run dev` fixes it.

## Verified (production build on port 3100, Chrome via Playwright)
info → overlay; Escape → back to the list · category change → URL + count update · typing "jazz": nothing after
0.4 s, applied after 1 s, focus kept · search ✕ · Enter applies at once · reset ✕ → `/events`, fields emptied ·
Back → previous filters shown in the fields · screenshots at 900 px (one line) and 390 px (two rows).
Unit tests: `filtersHref`, `categoriesOf` (80 tests pass), lint and typecheck clean.

## Files
- `next.config.ts`: `allowedDevOrigins`
- `src/components/event-filters.tsx`: client filter bar
- `src/lib/events/filters-href.ts` (+ test), `src/lib/events/categories.ts` (+ test)
- `src/lib/venues/get-venues.ts`: only venues with current events
- `src/app/events/page.tsx`: passes categories / per-page options to the bar
- `src/components/event-card.tsx`, `src/components/event-info-button.tsx`: card layout, "info" label
