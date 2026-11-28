// GET /events (task 00011): the public list of current events, filters in the query string.
// Calls getEvents() directly (same app, no HTTP round trip to /api/events).
import { Suspense } from "react";
import { EventCard } from "@/components/event-card";
import { EventFilters } from "@/components/event-filters";
import { Pagination } from "@/components/pagination";
import { categoriesOf } from "@/lib/events/categories";
import { filterEvents } from "@/lib/events/filter-events";
import { getEvents } from "@/lib/events/get-events";
import { paginate } from "@/lib/events/paginate";
import {
  PER_PAGE_OPTIONS,
  parseCategory,
  parseLanguage,
  parsePage,
  parsePerPage,
  parseSearch,
  sanitize,
} from "@/lib/events/params";
import { getVenues } from "@/lib/venues/get-venues";

export const metadata = { title: "Events" };

// Static shell: rendered once, served instantly. With Cache Components, reading searchParams is request data:
// it must happen inside <Suspense>, otherwise the build fails ("Uncached data was accessed outside of <Suspense>").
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
  // searchParams is a Promise (Next 15+); a value can be string | string[] → copy into URLSearchParams,
  // so the page uses exactly the same parse* functions as the API
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    for (const v of [value ?? []].flat()) params.append(key, v);
  }
  const language = parseLanguage(params);
  const venue = sanitize(params.get("venue"));
  const category = parseCategory(params);
  const q = parseSearch(params);
  const perPage = parsePerPage(params);

  // the two queries are independent: run them at the same time
  const [all, venues] = await Promise.all([getEvents({ language, venue }), getVenues()]);
  const filtered = filterEvents(all, { category, q });
  // task 00012: render only one page of cards (888 cards = ~2 MB of HTML); the filters still run on the full list
  const { items: events, page, pageCount, total, from, to } = paginate(filtered, perPage, parsePage(params));

  return (
    <>
      {/* categories: only those with events (in the chosen venue) → no option that shows an empty list (task 00016).
          The lists are passed in: EventFilters is a Client Component, it doesn't import server code */}
      <EventFilters
        venues={venues}
        categories={categoriesOf(all, category)}
        perPageOptions={PER_PAGE_OPTIONS}
        current={{ category, venue, q, language, perPage }}
      />
      <p className="my-4 text-sm text-zinc-500">
        {total} events{pageCount > 1 && ` · showing ${from}–${to}`}
      </p>
      {total === 0 ? (
        <p>No events match these filters.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {events.map((e) => (
            <EventCard key={e.id} event={e} language={language} />
          ))}
        </ul>
      )}
      <Pagination params={params} page={page} pageCount={pageCount} />
    </>
  );
}
