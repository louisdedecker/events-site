import { and, asc, eq, gte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { events, scrapeFiles, venues } from "@/db/schema";
import { cacheEventsData } from "@/lib/events/cache";

/**
 * For the venue dropdown on /events (task 011) and the MCP server: code + display name + city, sorted by name.
 * Only venues with at least one current event (task 016): a venue whose events all left its site doesn't offer
 * an option that shows nothing. "Current" = the same rule as the list (query.ts): seen by the venue's latest import.
 * `city` (task 030, MCP only): the venue's most frequent one, as an event can take place elsewhere.
 * Cached until the next import (task 033).
 */
export async function getVenues() {
  "use cache";
  cacheEventsData();
  const latestImport = sql`(
    select max(${scrapeFiles.importedAt}) from ${scrapeFiles}
    where ${scrapeFiles.venueCode} = ${venues.code}
  )`;
  // Drizzle infers the return type: Promise<{ code: string; name: string; city: string }[]>
  return getDb()
    .select({
      code: venues.code,
      name: venues.name,
      city: sql<string>`mode() within group (order by ${events.city})`, // the most frequent value of the group
    })
    .from(venues)
    // inner join: a venue without current events has no row to join, so it's left out
    .innerJoin(events, and(eq(events.venueCode, venues.code), gte(events.lastSeenAt, latestImport)))
    .groupBy(venues.code, venues.name)
    .orderBy(asc(venues.name));
}
