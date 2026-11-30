// The two SQL queries behind GET /api/events (task 006). The SQL they produce is explained in the task document.
import { and, asc, eq, gte, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { events, eventTranslations, scrapeFiles, sessions } from "@/db/schema";
import { languageOrder } from "@/lib/languages";

export interface EventQueryOptions {
  language: string;
  venue?: string;
  /** One event only (the detail page / overlay, task 014). */
  id?: string;
}

export async function queryEvents(opts: EventQueryOptions) {
  const order = languageOrder(opts.language);
  // ARRAY['fr','en','nl']::text[], each value sent as a query parameter ($1, $2…), never pasted into the SQL
  const orderArray = sql`ARRAY[${sql.join(order.map((l) => sql`${l}`), sql`, `)}]::text[]`;

  // "Current" event = seen by the latest import of its venue (the import gives last_seen_at and imported_at the
  // same timestamp). Events that left the venue's site stay in the table but aren't returned.
  const latestImport = sql`(
    select max(${scrapeFiles.importedAt}) from ${scrapeFiles}
    where ${scrapeFiles.venueCode} = ${events.venueCode}
  )`;

  // Query 1: one row per event (DISTINCT ON), with the best translation: the first in `order` that exists.
  const rows = await getDb()
    .selectDistinctOn([events.id], {
      event: events,
      text: {
        title: eventTranslations.title,
        subtitle: eventTranslations.subtitle,
        description: eventTranslations.description,
        url: eventTranslations.url,
        tags: eventTranslations.tags,
      },
    })
    .from(events)
    .innerJoin(eventTranslations, eq(eventTranslations.eventId, events.id))
    .where(
      and(
        gte(events.lastSeenAt, latestImport),
        opts.venue ? eq(events.venueCode, opts.venue) : undefined, // `and()` ignores undefined
        opts.id ? eq(events.id, opts.id) : undefined,
      ),
    )
    .orderBy(events.id, sql`array_position(${orderArray}, ${eventTranslations.language}::text)`);

  // Query 2: the sessions of those events, in their original order.
  const ids = rows.map((r) => r.event.id);
  const sessionRows = ids.length
    ? await getDb()
        .select()
        .from(sessions)
        .where(inArray(sessions.eventId, ids))
        .orderBy(asc(sessions.eventId), asc(sessions.position))
    : [];

  return { rows, sessionRows };
}
