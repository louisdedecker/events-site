// Integration tests: they use the real test database (bel_events_test, see .env.test and test/global-setup.ts).
import { sql } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/db";
import { countRows, resetDatabase } from "../../../test/db";
import { IMPORT_LOCK_ID, importEvents, ImportRunningError } from "./import-events";

const FIXTURES = "test/fixtures/scraped";

describe("importEvents (database)", () => {
  beforeAll(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {}); // the fixtures contain a broken file and a bad event on purpose
  });
  afterAll(() => vi.restoreAllMocks());
  beforeEach(async () => {
    await resetDatabase();
    vi.mocked(revalidateTag).mockClear(); // a no-op vi.fn() in tests (test/setup-next-cache.ts)
  });

  it("imports every valid file and event, and reports what it skipped", async () => {
    const result = await importEvents({ dir: FIXTURES });

    expect(result).toMatchObject({
      files: 4,
      events: 4, // ab:lorde, ab:jazz-night, botanique:two-nights, trix:expo-posters
      skippedFiles: ["scraped-events-en-broken.json"],
      skippedEvents: 1, // botanique:opera (unknown category)
    });
    expect(await countRows()).toEqual({
      venues: 3,
      scrape_files: 4,
      events: 4,
      event_translations: 5, // ab:lorde has en + fr
      sessions: 5, // two-nights has 2 sessions, taken once (not once per language)
    });
    // venues.categories is an event_category[]: the unknown "opera" of the botanique envelope is left out
    const venueRows = await getDb().execute<{ code: string; categories: string }>(
      sql`select code, categories::text from venues order by code`,
    );
    expect(venueRows.rows).toEqual([
      { code: "ab", categories: "{concert}" },
      { code: "botanique", categories: "{concert}" },
      { code: "trix", categories: "{concert,exhibition}" },
    ]);
  });

  it("is idempotent: a second import gives the same rows and keeps first_seen_at", async () => {
    await importEvents({ dir: FIXTURES });
    const before = await countRows();
    const first = await getDb().execute<{ first_seen_at: string; last_seen_at: string }>(
      sql`select first_seen_at::text, last_seen_at::text from events where id = 'ab:lorde'`,
    );

    await importEvents({ dir: FIXTURES });
    const second = await getDb().execute<{ first_seen_at: string; last_seen_at: string }>(
      sql`select first_seen_at::text, last_seen_at::text from events where id = 'ab:lorde'`,
    );

    expect(await countRows()).toEqual(before);
    expect(second.rows[0].first_seen_at).toBe(first.rows[0].first_seen_at);
    expect(second.rows[0].last_seen_at > first.rows[0].last_seen_at).toBe(true);
  });

  it("stores the raw start next to the typed one, and the JSONB columns as JSON", async () => {
    await importEvents({ dir: FIXTURES });
    const { rows } = await getDb().execute<{ start_raw: string; start_at: string; time: string; participants: unknown }>(
      sql`select start_raw, start_at::text, time::text, participants from sessions where event_id = 'ab:lorde'`,
    );
    expect(rows[0].start_raw).toBe("2027-03-10T20:00:00+01:00");
    expect(rows[0].start_at).toBe("2027-03-10 19:00:00+00"); // the instant, in UTC
    expect(rows[0].time).toBe("20:00:00");
    expect(rows[0].participants).toEqual([
      { name: "Lorde", role: "headliner" },
      { name: "Support Act", role: "support", time: "20:00" },
    ]);
  });

  it("refuses to run while another import holds the lock", async () => {
    // Simulate a running import: hold the same advisory lock in another transaction.
    await getDb().transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(${IMPORT_LOCK_ID})`);
      await expect(importEvents({ dir: FIXTURES })).rejects.toBeInstanceOf(ImportRunningError);
    });
    expect((await countRows()).events).toBe(0); // nothing written
    expect(revalidateTag).not.toHaveBeenCalled(); // nothing changed: the cache stays (task 033)
  });

  it("clears the events cache once, after a successful import (task 033)", async () => {
    await importEvents({ dir: FIXTURES });
    expect(revalidateTag).toHaveBeenCalledTimes(1);
    expect(revalidateTag).toHaveBeenCalledWith("events", { expire: 0 });
  });
});
