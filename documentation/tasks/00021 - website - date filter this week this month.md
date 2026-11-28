# 00021 - website - date filter: all time / this week / this month

Status: done ✅ (since task 00022 the site hides past events, so "All time" = from today on)

## Overview
A new dropdown in the filter bar, **after the venues**: *All time* · *This week* · *This month*.
It is a URL parameter like the other filters (`/fr/events?when=week`), so it works with Back/Forward, links and
the reset (x). `GET /api/events` accepts the same `?when=` (same filter function, as for `category` and `q`).

## Decisions
| Question | Choice | Why |
|---|---|---|
| "This week" | **today → Sunday** (week starts on Monday) | Belgian convention; days already gone aren't useful. On a Sunday it is just today |
| "This month" | **today → last day of the month** | same reasoning |
| Whose "today"? | **Belgium** (`Europe/Brussels`) | the server (Coolify) runs in UTC: at 00:30 in Brussels it is still "yesterday" in UTC |
| When does an event match? | **one of its sessions** falls in the period | an event with 12 dates matches if one is this week |
| Exhibitions (`session.end`) | match **while they run** | an exhibition that opened in October and runs until January is "on this week" |
| Where is it filtered? | in TypeScript, in `filterEvents()` | same place as category/search (task 00011, decision 2); a few hundred events |
| URL parameter | `when=week` / `when=month`, absent = all time | short; unknown values are ignored like the other filters |

## Implementation

### 1. Pure date logic: `src/lib/events/date-range.ts`
Works on `"YYYY-MM-DD"` strings, so the server's time zone never matters:

```ts
export function todayInBelgium(now = new Date()): IsoDate {
  // "en-CA" happens to format dates as YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(now);
}

export function dateRange(when: When, today: IsoDate) {
  if (when === "week") {
    const weekday = new Date(`${today}T00:00:00Z`).getUTCDay(); // 0 = Sunday
    return { from: today, to: addDays(today, (7 - weekday) % 7) }; // until Sunday
  }
  const [y, m] = today.split("-").map(Number);
  // month m (1-based) as a 0-based JS month = next month; day 0 of it = last day of this month
  return { from: today, to: new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10) };
}

export function isInRange(event: Event, { from, to }) {
  return event.sessions.some((s) => {
    const lastDay = s.end ? s.end.slice(0, 10) : s.date;
    return s.date <= to && lastDay >= from; // two periods overlap: starts before the other ends, ends after it starts
  });
}
```
Comparing `"2026-11-29" <= "2026-12-01"` as **strings** is correct: the format sorts like the dates.

### 2. Parsing: `parseWhen()` in `src/lib/events/params.ts`
Same pattern as `parseCategory()`: only a value from `WHEN_OPTIONS = ["week", "month"]`, otherwise `undefined`.

### 3. Filtering: `filterEvents()` gets `when` (and `today`, only for the tests)
```ts
const range = when ? dateRange(when, today ?? todayInBelgium()) : undefined;
return events.filter((e) => {
  if (category && e.category !== category) return false;
  if (range && !isInRange(e, range)) return false;
  // … search …
});
```
`today` is a parameter so the tests don't depend on the day they run (otherwise they'd pass today and fail tomorrow).

### 4. Page, API, filter bar
- `page.tsx` and `api/events/route.ts`: `const when = parseWhen(query)` → `filterEvents(all, { category, q, when })`
- `filters-href.ts`: `when` added to `FilterValues` and its URL name
- `event-filters.tsx`: one more `<select data-filter="when">` after the venues; the existing `onSelectChange`
  handler needed no change (it reads `data-filter`)
- `messages/{en,fr,nl}.json`: `filters.when`, `allTime`, `when_week`, `when_month`

## Tests
- `date-range.test.ts`: Belgian "today" around midnight UTC, week on Monday/Wednesday/Sunday, a week across the new
  year, February in a leap year, overlap (both ends included, exhibition still running)
- `filter-events.test.ts`, `params.test.ts`, `filters-href.test.ts`: the new option
- checked on the dev server (Sunday 2026-11-29): all time 888, this week 5, this month 10 events

## Also changed
- `documentation/api-endpoints.md`: `when` parameter + curl example
- `documentation/specs/website-specs.md`: status row
