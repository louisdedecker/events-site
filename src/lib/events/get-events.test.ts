// Integration tests: import the fixtures into the test database, then query them like GET /api/events does.
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/db";
import { importEvents } from "@/lib/import/import-events";
import { resetDatabase } from "../../../test/db";
import { getEvents } from "./get-events";

const FIXTURES = "test/fixtures/scraped";
const ids = (events: { id: string }[]) => events.map((e) => e.id);

describe("getEvents (database)", () => {
  beforeAll(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterAll(() => vi.restoreAllMocks());
  beforeEach(async () => {
    await resetDatabase();
    await importEvents({ dir: FIXTURES });
  });

  it("returns every current event, sorted by first day", async () => {
    expect(ids(await getEvents({ language: "en" }))).toEqual([
      "trix:expo-posters", // 2027-01-15 (date only)
      "ab:jazz-night", // 2027-02-01 (date only)
      "ab:lorde", // 2027-03-10
      "botanique:two-nights", // 2027-05-01
    ]);
  });

  it("picks the requested language, and falls back per event (en → fr → nl)", async () => {
    const fr = await getEvents({ language: "fr" });
    const title = (id: string) => fr.find((e) => e.id === id)?.title;
    expect(title("ab:lorde")).toBe("Lorde (FR)"); // has a French translation
    expect(title("ab:jazz-night")).toBe("Jazz Night"); // English only → English
    expect(title("trix:expo-posters")).toBe("Affiches uit 20 jaar Trix"); // Dutch only → Dutch
  });

  it("filters on venue; an unknown venue gives []", async () => {
    expect(ids(await getEvents({ language: "en", venue: "ab" })).sort()).toEqual(["ab:jazz-night", "ab:lorde"]);
    expect(await getEvents({ language: "en", venue: "x" })).toEqual([]);
  });

  it("returns the scraper's JSON: raw start, HH:MM, sessions in their original order, no null keys", async () => {
    const [lorde] = await getEvents({ language: "en", venue: "ab" }).then((es) => es.filter((e) => e.id === "ab:lorde"));
    expect(lorde.sessions[0]).toMatchObject({ start: "2027-03-10T20:00:00+01:00", time: "20:00", doors: "19:00" });
    expect(lorde.location.geo).toEqual({ lat: 50.8467, lng: 4.3488 });
    const twoNights = (await getEvents({ language: "en", venue: "botanique" }))[0];
    expect(twoNights.sessions.map((s) => s.date)).toEqual(["2027-05-02", "2027-05-01"]); // as in the file
    expect(JSON.stringify(await getEvents({ language: "en" }))).not.toContain("null");
  });

  describe("an event that left the venue's site", () => {
    let dir: string;
    beforeAll(async () => {
      // Same files, but the next scrape of AB (en) no longer contains ab:jazz-night.
      dir = await mkdtemp(path.join(tmpdir(), "bel-events-"));
      await cp(FIXTURES, dir, { recursive: true });
      const file = path.join(dir, "scraped-events-en-ab.json");
      const data = JSON.parse(await readFile(file, "utf8"));
      data.events = data.events.filter((e: { id: string }) => e.id !== "ab:jazz-night");
      data.count = data.events.length;
      await writeFile(file, JSON.stringify(data));
    });
    afterAll(() => rm(dir, { recursive: true, force: true }));

    it("is no longer returned, but stays in the events table", async () => {
      await importEvents({ dir });
      expect(ids(await getEvents({ language: "en" }))).not.toContain("ab:jazz-night");
      const { rows } = await getDb().execute(sql`select id from events where id = 'ab:jazz-night'`);
      expect(rows).toHaveLength(1);
    });
  });
});
