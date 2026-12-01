// Entry point for "give me the events": used by GET /api/events, later by the website and the MCP server
// (they call this function directly, no HTTP round trip).
import type { Event } from "@/types/events-entities";
import { cacheEventsData } from "./cache";
import { type EventQueryOptions, queryEvents } from "./query";
import { type SessionRow, toApiEvent } from "./to-api-event";

/** Sort key: first day of the event, then first start time (events with a time before date-only ones that day). */
function sortKey(firstStart: Date | null, sessionRows: SessionRow[]): string {
  // the smallest date in one pass (rule `js-min-max-loop`): no array copy + sort per event, ~900 events per list
  let firstDay = "9999-12-31";
  for (const s of sessionRows) if (s.date < firstDay) firstDay = s.date;
  return `${firstDay}|${firstStart?.toISOString() ?? "~"}`; // "~" sorts after any ISO string
}

/**
 * All current events in one language (and venue), sorted by date. Cached (task 033): one entry per
 * `{ language, venue, id }`, until the next import or 1 hour; the per-visit filters (upcoming, search…) run after.
 */
export async function getEvents(opts: EventQueryOptions): Promise<Event[]> {
  "use cache";
  cacheEventsData();
  const { rows, sessionRows } = await queryEvents(opts);
  const sessionsByEvent = Map.groupBy(sessionRows, (s) => s.eventId); // Node 21+

  return rows
    .map((r) => {
      const eventSessions = sessionsByEvent.get(r.event.id) ?? [];
      return { key: sortKey(r.event.firstStart, eventSessions), event: toApiEvent(r.event, r.text, eventSessions) };
    })
    // DISTINCT ON forced "ORDER BY id" in SQL; now sort by date (id as tie-breaker, for a stable order)
    .sort((a, b) => a.key.localeCompare(b.key) || a.event.id.localeCompare(b.event.id))
    .map((x) => x.event);
}

/** One current event, in the best available language; null when it doesn't exist (or left the venue's site). */
export async function getEvent(id: string, language: string): Promise<Event | null> {
  "use cache"; // its own small entry per event × language: the overlay doesn't load the whole list (task 033)
  cacheEventsData();
  return (await getEvents({ id, language }))[0] ?? null;
}
