// GET /events (task 00011): the public list of current events, filters in the query string.
// Calls getEvents() directly (same app, no HTTP round trip to /api/events).
import { Suspense } from "react";
import { EventCard } from "@/components/event-card";
import { EventFilters } from "@/components/event-filters";
import { filterEvents } from "@/lib/events/filter-events";
import { getEvents } from "@/lib/events/get-events";
import { parseCategory, parseLanguage, parseSearch, sanitize } from "@/lib/events/params";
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
          {events.map((e) => (
            <EventCard key={e.id} event={e} language={language} />
          ))}
        </ul>
      )}
    </>
  );
}
