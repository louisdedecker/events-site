// Integration tests (test database): an event keeps its id, and so its "seen" marks, from one daily import to the next.
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { getEvents } from "@/lib/events/get-events";
import { getMarks, setInterested, setSeen } from "@/lib/marks/marks";
import { resetDatabase } from "../../../test/db";
import { importEvents } from "./import-events";

const ALICE = "user-alice";
const START = "2027-02-05T20:00:00+01:00";

interface Sample {
  id: string;
  title?: string;
  image?: string;
  start?: string;
  url?: string;
}
const event = ({ id, title = "Kamillas", image = "kamillas.webp", start = START, url }: Sample) => ({
  id,
  title,
  image,
  category: "concert",
  url: url ?? `https://trix.example/${id}`,
  location: { venue: "Trix", city: "Antwerp" },
  sessions: [{ start, date: start.slice(0, 10), status: "available" }],
});

describe("ids stay the same from one import to the next (database)", () => {
  let dir: string;

  /** One morning: n8n writes the files (`null` = no file for that language), then calls the import. */
  async function day(files: Record<string, Sample[]>) {
    await rm(dir, { recursive: true, force: true });
    dir = await mkdtemp(path.join(tmpdir(), "scrape-"));
    for (const [language, list] of Object.entries(files)) {
      const envelope = {
        schemaVersion: 1,
        source: "trix",
        sourceName: "Trix",
        sourceUrl: "https://trix.example",
        categories: ["concert"],
        scrapedAt: "2026-12-18T08:00:00.000Z",
        count: list.length,
        events: list.map(event),
      };
      await writeFile(path.join(dir, `scraped-events-${language}-trix.json`), JSON.stringify(envelope));
    }
    await importEvents({ dir });
  }
  const listed = async () => (await getEvents({ language: "en" })).map((e) => e.id).sort();

  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "scrape-"));
    await resetDatabase();
    await getDb().insert(users).values({ id: ALICE, name: "", email: "alice@example.com" });
  });
  afterEach(() => rm(dir, { recursive: true, force: true }));

  it("published in nl first, in en the day after (other slug): same id, still seen", async () => {
    await day({ en: [], nl: [{ id: "trix:kamillas" }] });
    await setSeen(ALICE, "trix:kamillas", true);

    await day({ en: [{ id: "trix:kamillas-1" }], nl: [{ id: "trix:kamillas" }] });

    expect(await listed()).toEqual(["trix:kamillas"]);
    expect((await getMarks(ALICE)).events["trix:kamillas"].seen).toBe(true);
  });

  it("the en page disappears for a day: same id", async () => {
    await day({ en: [{ id: "trix:kamillas-1" }], nl: [{ id: "trix:kamillas" }] });
    await day({ en: [], nl: [{ id: "trix:kamillas" }] });
    expect(await listed()).toEqual(["trix:kamillas-1"]);
  });

  it("the image changes in one language only: no second event", async () => {
    await day({ en: [{ id: "trix:swan-lake", title: "Swan Lake" }], nl: [{ id: "trix:zwanenmeer", title: "Het Zwanenmeer" }] });
    await day({
      en: [{ id: "trix:swan-lake", title: "Swan Lake", image: "new.webp" }],
      nl: [{ id: "trix:zwanenmeer", title: "Het Zwanenmeer" }],
    });
    expect(await listed()).toEqual(["trix:swan-lake"]);
  });

  it("the venue renames the page (same title and day): same id, also when it is renamed again", async () => {
    await day({ en: [{ id: "trix:kamillas" }] });
    await day({ en: [{ id: "trix:kamillas-new", image: "new.webp" }] });
    await day({ en: [{ id: "trix:kamillas-newer", image: "newer.webp", start: "2027-02-05T19:30:00+01:00" }] });
    expect(await listed()).toEqual(["trix:kamillas"]);
  });

  it("two look-alike shows of one file stay two, whatever the order", async () => {
    await day({ en: [{ id: "trix:a" }] });
    await day({ en: [{ id: "trix:b" }, { id: "trix:a" }], nl: [{ id: "trix:b" }, { id: "trix:a" }] });
    expect(await listed()).toEqual(["trix:a", "trix:b"]);
  });

  it("another show with the same image and start is a new event once the first is gone", async () => {
    await day({ en: [{ id: "trix:a", title: "Night one" }] });
    await day({ en: [{ id: "trix:b", title: "Something else" }] });
    expect(await listed()).toEqual(["trix:b"]);
  });

  it("marks left on an old duplicate move to the event it turns out to be", async () => {
    await day({ en: [{ id: "trix:kamillas-1" }], nl: [{ id: "trix:kamillas" }] });
    // as before 2026-12-15: the nl page had its own row, and Alice marked that one
    await getDb().execute(sql`delete from event_source_ids where source_id = 'trix:kamillas'`);
    await getDb().execute(sql`
      insert into events (id, venue_code, category, location_venue, city, last_date, last_seen_at)
      values ('trix:kamillas', 'trix', 'concert', 'Trix', 'Antwerp', '2027-02-05', '2026-12-01')`);
    await setSeen(ALICE, "trix:kamillas", true);
    await setInterested(ALICE, "trix:kamillas-1", true);

    await day({ en: [{ id: "trix:kamillas-1" }], nl: [{ id: "trix:kamillas" }] });

    expect(await listed()).toEqual(["trix:kamillas-1"]);
    expect((await getMarks(ALICE)).events["trix:kamillas-1"]).toEqual({ seen: true, interested: true });
  });
});
