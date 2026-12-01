# 012 - ✅ - website - results per page

## Why
`/events` rendered all ~888 events at once: ~2.1 MB of HTML and ~1.15 s per request in dev. The database was not
the bottleneck (`GET /api/events` takes ~0.04 s); the time went into React rendering 888 cards and the browser
receiving and laying them out.

## What
- a **Per page** dropdown in the filter form: `25` (default), `100`, `200`, `All`
- **← Previous / Page x of y / Next →** links under the list
- the count line says `888 events · showing 101–200`

Result (dev, measured at 100 per page): ~264 KB, ~0.19 s.

## URL parameters
| param      | values              | default | invalid value →               |
|------------|---------------------|---------|-------------------------------|
| `per_page` | `25`, `100`, `200`, `all` | `25` | `25`                    |
| `page`     | whole number ≥ 1    | `1`     | `1`; past the end → last page |

Only the website page uses these; `GET /api/events` is unchanged (it still returns the full array).

## How it works

### 1. Parse, like the other filters (`src/lib/events/params.ts`)
```ts
// src/lib/events/per-page.ts: no imports, so client components can use it without pulling in the DB schema
export const PER_PAGE_OPTIONS = ["25", "100", "200", "all"] as const; // one list, used by the parser AND the <select>
export const DEFAULT_PER_PAGE: PerPage = "25"; // one default: parser, filtersHref (left out of URLs), reset button

// src/lib/events/params.ts
export function parsePerPage(params: URLSearchParams): PerPage { … }  // unknown → DEFAULT_PER_PAGE
export function parsePage(params: URLSearchParams): number { … }      // not a whole number ≥ 1 → 1
```
`as const` makes TypeScript treat the array as the literal values `"25" | "100" | "200" | "all"`, so
`type PerPage = (typeof PER_PAGE_OPTIONS)[number]` stays in sync with the list by itself.

### 2. Filter first, then slice (`src/lib/events/paginate.ts`)
```ts
const filtered = filterEvents(all, { category, q });                     // full list → matches
const { items, page, pageCount, total, from, to } = paginate(filtered, perPage, parsePage(params));
```
Order matters: paginating before filtering would give pages with fewer events than asked and a wrong total.
`paginate()` is a pure function (no DB, no React), so it is unit-tested in `paginate.test.ts`:
it clamps `?page=99` to the last page and always returns `pageCount ≥ 1`, even for an empty list.

Why slice in TypeScript and not `LIMIT/OFFSET` in SQL? Category and search filtering already run in TypeScript
(task 011, decision 2: the search must look at the translation that is shown), and SQL can only page
correctly if it also filters. The query (~40 ms) was never the slow part; rendering was. Moving filters + paging to
SQL becomes worth it if the data grows to many thousands of events.

### 3. Links, no JavaScript (`src/components/pagination.tsx`)
Each link is the current query string with only `page` changed, so the filters are kept:
```ts
const next = new URLSearchParams(params);   // copy
page === 1 ? next.delete("page") : next.set("page", String(page));
```
The filter form has **no** `page` field, so submitting new filters goes back to page 1 automatically (staying
on page 7 of a search with 2 pages would be confusing).

## Files
- `src/lib/events/per-page.ts`: `PER_PAGE_OPTIONS`, `DEFAULT_PER_PAGE`
- `src/lib/events/params.ts`: `parsePerPage`, `parsePage`
- `src/lib/events/paginate.ts` + `paginate.test.ts`
- `src/components/pagination.tsx` (new), `src/components/event-filters.tsx` (dropdown)
- `src/app/events/page.tsx`: wires it together
