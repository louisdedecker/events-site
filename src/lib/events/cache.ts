// The cache of the events data (task 033). The functions that read the shared data (getEvents, getEvent, getVenues,
// getLastImport) start with "use cache": Next.js keeps their result in the server's memory, keyed by their
// arguments. The data only changes when the import runs, so the import clears it (revalidateTag in importEvents).
import { cacheLife, cacheTag } from "next/cache";

/** The label of every cached events entry: `revalidateTag(EVENTS_CACHE_TAG, …)` clears them all at once. */
export const EVENTS_CACHE_TAG = "events";

/**
 * Call it first thing inside a "use cache" function: tags the entry and sets its lifetime.
 * `hours` (decision 1): without an import, refreshed in the background after 1 hour, never served older than 1 day;
 * it only matters for data changed outside the import (an SQL fix, a migration).
 */
export function cacheEventsData() {
  cacheTag(EVENTS_CACHE_TAG);
  cacheLife("hours");
}
