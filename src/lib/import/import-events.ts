// POST /api/events/fetch: reads every scrape file and upserts it into PostgreSQL, in ONE transaction (task 005).
import { eq, sql } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { getDb } from "@/db";
import { events, eventTranslations, scrapeFiles, sessions, venues } from "@/db/schema";
import { env } from "@/lib/env";
import { EVENTS_CACHE_TAG } from "@/lib/events/cache";
import { FALLBACK_LANGUAGES } from "@/lib/languages";
import { markNewDatesSeen } from "@/lib/marks/same-show";
import type { Event } from "@/types/events-entities";
import { loadEventIds, saveEventIds } from "./event-ids-store";
import { invalidReason, knownCategories, mapEvent } from "./map-event";
import { listScrapeFiles, readScrapeFile } from "./scrape-files";

/** Thrown when another import holds the lock: the route answers 409. */
export class ImportRunningError extends Error {
  constructor() {
    super("Import already running");
  }
}

/** Any number: it only has to be the same for every import. PostgreSQL gives it no meaning. */
export const IMPORT_LOCK_ID = 424242;

export interface ImportResult {
  files: number; // files imported
  events: number; // distinct events imported
  skippedFiles: string[]; // file names that couldn't be read / validated
  skippedEvents: number; // events left out because they were invalid (details in the server log)
  durationMs: number;
}

export async function importEvents(opts: { dir?: string } = {}): Promise<ImportResult> {
  const started = Date.now();
  // ONE timestamp for the whole import: events.last_seen_at and scrape_files.imported_at get the same value,
  // that's how GET /api/events knows which events are in the latest scrape.
  const now = new Date();

  // en first, then fr, nl (then any other language): the first file containing an event provides its sessions.
  const rank = (l: string) => (FALLBACK_LANGUAGES.includes(l) ? FALLBACK_LANGUAGES.indexOf(l) : FALLBACK_LANGUAGES.length);
  const files = (await listScrapeFiles(opts.dir ?? env.eventsDataDir)).sort((a, b) => rank(a.language) - rank(b.language));

  const skippedFiles: string[] = [];
  const sessionsDone = new Set<string>();
  let skippedEvents = 0;

  // Everything inside: BEGIN … COMMIT. If anything throws, Drizzle runs ROLLBACK and the database is unchanged.
  await getDb().transaction(async (tx) => {
    // Advisory lock: a lock on a number we choose, released automatically at the end of the transaction.
    // A second import started meanwhile (n8n + a manual call) gets `false` and stops right away.
    const lock = await tx.execute<{ ok: boolean }>(sql`select pg_try_advisory_xact_lock(${IMPORT_LOCK_ID}) as ok`);
    if (!lock.rows[0]?.ok) throw new ImportRunningError();

    // which event each scraper id belongs to, from the previous imports (event-ids.ts)
    const eventIds = await loadEventIds(tx);

    for (const file of files) {
      const data = await readScrapeFile(file.filePath);
      if (!data) {
        skippedFiles.push(file.fileName);
        continue;
      }

      const categories = knownCategories(data.categories); // venues.categories is an event_category[]

      // UPSERT = INSERT … ON CONFLICT (key) DO UPDATE SET …: insert the row, or update it if it already exists.
      await tx
        .insert(venues)
        .values({ code: file.venue, name: data.sourceName, sourceUrl: data.sourceUrl, categories })
        .onConflictDoUpdate({
          target: venues.code,
          set: { name: data.sourceName, sourceUrl: data.sourceUrl, categories, updatedAt: now },
        });

      const idsInFile = new Set((data.events as Event[]).map((e) => e?.id));
      for (const raw of data.events as Event[]) {
        const reason = invalidReason(raw);
        if (reason) {
          console.warn(`[import] skipping event ${String(raw?.id)} in ${file.fileName}: ${reason}`);
          skippedEvents++;
          continue;
        }
        // the id this event got the first time we saw it, whatever its id in today's file (event-ids.ts)
        const id = eventIds.idFor(file.venue, file.language, raw, idsInFile);
        const e = id === raw.id ? raw : { ...raw, id };
        const row = mapEvent(e, file.venue, file.language, now);

        // `excluded` is PostgreSQL's name for "the row we tried to insert". first_seen_at is NOT in the list:
        // it keeps the value of the first import that saw the event.
        await tx
          .insert(events)
          .values(row.event)
          .onConflictDoUpdate({
            target: events.id,
            set: {
              venueCode: sql`excluded.venue_code`,
              category: sql`excluded.category`,
              locationVenue: sql`excluded.location_venue`,
              city: sql`excluded.city`,
              address: sql`excluded.address`,
              lat: sql`excluded.lat`,
              lng: sql`excluded.lng`,
              image: sql`excluded.image`,
              thumbnail: sql`excluded.thumbnail`,
              performanceLanguage: sql`excluded.performance_language`,
              details: sql`excluded.details`,
              firstStart: sql`excluded.first_start`,
              lastDate: sql`excluded.last_date`,
              lastSeenAt: now,
            },
          });

        await tx
          .insert(eventTranslations)
          .values(row.translation)
          .onConflictDoUpdate({
            target: [eventTranslations.eventId, eventTranslations.language],
            set: {
              title: sql`excluded.title`,
              subtitle: sql`excluded.subtitle`,
              description: sql`excluded.description`,
              url: sql`excluded.url`,
              tags: sql`excluded.tags`,
            },
          });

        // Sessions have no stable id: replace them all, once per event, from the first language that has it.
        if (!sessionsDone.has(e.id)) {
          await tx.delete(sessions).where(eq(sessions.eventId, e.id));
          await tx.insert(sessions).values(row.sessions);
          sessionsDone.add(e.id);
        }
      }

      await tx
        .insert(scrapeFiles)
        .values({
          venueCode: file.venue,
          language: file.language,
          scrapedAt: new Date(data.scrapedAt),
          eventCount: data.count ?? data.events.length,
          schemaVersion: data.schemaVersion,
          importedAt: now,
        })
        .onConflictDoUpdate({
          target: [scrapeFiles.venueCode, scrapeFiles.language],
          set: {
            scrapedAt: sql`excluded.scraped_at`,
            eventCount: sql`excluded.event_count`,
            schemaVersion: sql`excluded.schema_version`,
            importedAt: now,
          },
        });
    }

    await saveEventIds(tx, eventIds);
    // a new date of a show the user has seen is seen too (after saveEventIds: it moves marks to the right event)
    await markNewDatesSeen(tx);
  });

  // Only here, after the COMMIT: a failed import (rollback) or a taken lock throws before, nothing changed then.
  // `expire: 0` (decision 2): no old list is served any more, the next visit reads PostgreSQL and sees the new events.
  revalidateTag(EVENTS_CACHE_TAG, { expire: 0 });

  return {
    files: files.length - skippedFiles.length,
    events: sessionsDone.size,
    skippedFiles,
    skippedEvents,
    durationMs: Date.now() - started,
  };
}
