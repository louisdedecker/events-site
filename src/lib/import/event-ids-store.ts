// Loads and saves EventIds (event-ids.ts) inside the import's transaction.
import { asc, eq, sql } from "drizzle-orm";
import type { getDb } from "@/db";
import { events, eventSourceIds, eventTranslations, sessions, userEventMarks } from "@/db/schema";
import { EventIds } from "./event-ids";

type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

/** Every scraper id met so far, and what its event looked like at the last import that saw it. */
export async function loadEventIds(tx: Tx): Promise<EventIds> {
  const ids = new EventIds();
  // one after the other: a transaction is one connection, it runs one query at a time
  const names = await tx.select().from(eventSourceIds).orderBy(asc(eventSourceIds.createdAt), asc(eventSourceIds.sourceId));
  // only events with a scraper id: the duplicates from before 2026-12-15 have none, nothing must match them
  const known = new Set(names.map((n) => n.eventId));
  for (const n of names) ids.addName(n.sourceId, n.eventId);

  const texts = await tx
    .select({
      id: events.id,
      venueCode: events.venueCode,
      image: events.image,
      thumbnail: events.thumbnail,
      language: eventTranslations.language,
      title: eventTranslations.title,
      url: eventTranslations.url,
    })
    .from(events)
    .innerJoin(eventTranslations, eq(eventTranslations.eventId, events.id));
  const starts = await tx
    .select({ eventId: sessions.eventId, start: sessions.startRaw, date: sessions.date })
    .from(sessions)
    .orderBy(asc(sessions.eventId), asc(sessions.position));
  const sessionsOf = Map.groupBy(starts, (s) => s.eventId);

  for (const { id, venueCode, image, thumbnail, ...text } of texts) {
    if (known.has(id)) ids.addFacts(id, { venueCode, image: image ?? thumbnail, sessions: sessionsOf.get(id) ?? [] }, text);
  }
  return ids;
}

/** Saves the new scraper ids. Call it after the events are written (foreign key). */
export async function saveEventIds(tx: Tx, ids: EventIds) {
  for (const [sourceId, eventId] of ids.added) {
    await tx
      .insert(eventSourceIds)
      .values({ sourceId, eventId })
      .onConflictDoUpdate({ target: eventSourceIds.sourceId, set: { eventId } });
    if (sourceId === eventId) continue;
    // This scraper id had an event of its own before (a duplicate): what users marked there counts for the real event.
    // INSERT … SELECT: copies the marks in one query; a mark on either of the two stays
    await tx.execute(sql`
      insert into ${userEventMarks} (user_id, event_id, seen, interested, updated_at)
      select user_id, ${eventId}, seen, interested, updated_at from ${userEventMarks} where event_id = ${sourceId}
      on conflict (user_id, event_id) do update set
        seen = user_event_marks.seen or excluded.seen,
        interested = user_event_marks.interested or excluded.interested`);
  }
}
