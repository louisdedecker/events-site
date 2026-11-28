# 00022 - website - hide past events

Status: done ✅

## Overview
The website only shows events with a date **today or later**. An event whose dates are all before today is hidden,
whatever filter is chosen ("All time" of task 00021 now means "from today on").
`GET /api/events` is **unchanged**: it still returns every current event, past dates included (other clients may
want them).

## Why events are still "past" in the database
An event is "current" when the latest import of its venue saw it (task 00006). A venue's site often keeps showing
last week's concert, so on 2026-11-29 the list held 888 current events, 14 of them with only past dates.
None had both past and future dates, so hiding whole events is enough (no need to drop past sessions from a card).

## Implementation
One more option in `filterEvents()` (`src/lib/events/filter-events.ts`), reusing the overlap check of task 00021:

```ts
const day = today ?? todayInBelgium();
// `when` already starts today; `upcoming` alone = from today, no end
const range = when ? dateRange(when, day) : upcoming ? { from: day, to: "9999-12-31" } : undefined;
```

`isInRange()` keeps a session when its last day (`end`, or `date`) is ≥ today, so an exhibition that opened in
October and is still open stays visible.

In `src/app/[locale]/events/page.tsx` the upcoming list is computed **first**, then the user's filters run on it:

```ts
const all = filterEvents(current, { upcoming: true });
const filtered = filterEvents(all, { category, q, when });
```

So the category dropdown (`categoriesOf(all, …)`) also only offers categories that still have events to come.

## Tests
- `filter-events.test.ts`: yesterday hidden, today kept, running exhibition kept
- dev server, 2026-11-29: 874 events on the site (888 − 14), the API still returns 888
