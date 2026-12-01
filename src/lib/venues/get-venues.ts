import { and, asc, eq, exists, gte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { events, scrapeFiles, venues } from "@/db/schema";
import { cacheEventsData } from "@/lib/events/cache";

/**
 * For the venue dropdown on /events (task 011): code + display name, sorted by name.
 * Only venues with at least one current event (task 016): a venue whose events all left its site doesn't offer
 * an option that shows nothing. "Current" = the same rule as the list (query.ts): seen by the venue's latest import.
 * Cached until the next import (task 033).
 */
export async function getVenues() {
  "use cache";
  cacheEventsData();
  const latestImport = sql`(
    select max(${scrapeFiles.importedAt}) from ${scrapeFiles}
    where ${scrapeFiles.venueCode} = ${venues.code}
  )`;
  // Drizzle infers the return type: Promise<{ code: string; name: string }[]>
  return getDb()
    .select({ code: venues.code, name: venues.name })
    .from(venues)
    .where(
      // EXISTS (select 1 from events where venue_code = venues.code and last_seen_at >= <latest import>)
      exists(
        getDb()
          .select({ one: sql`1` })
          .from(events)
          .where(and(eq(events.venueCode, venues.code), gte(events.lastSeenAt, latestImport))),
      ),
    )
    .orderBy(asc(venues.name));
}
