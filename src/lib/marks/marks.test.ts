// Integration tests: they use the real test database (bel_events_test, see .env.test and test/global-setup.ts).
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { importEvents } from "@/lib/import/import-events";
import { setArtistReaction } from "@/lib/your-artists/artist-lists";
import { resetDatabase } from "../../../test/db";
import { getMarks, markPageNotSeen, markPageSeen, setInterested, setSeen } from "./marks";

const ALICE = "user-alice";
const BOB = "user-bob";

describe("marks (database)", () => {
  beforeAll(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {}); // the fixtures contain a broken file on purpose
  });
  afterAll(() => vi.restoreAllMocks());
  beforeEach(async () => {
    await resetDatabase();
    await importEvents({ dir: "test/fixtures/scraped" }); // events ab:lorde, ab:jazz-night, botanique:two-nights…
    await getDb()
      .insert(users)
      .values([
        { id: ALICE, name: "", email: "alice@example.com" },
        { id: BOB, name: "", email: "bob@example.com" },
      ]);
  });

  it("starts with no marks", async () => {
    expect(await getMarks(ALICE)).toEqual({ events: {}, artists: {} });
  });

  it("seen and interested are independent toggles on one row", async () => {
    await setSeen(ALICE, "ab:lorde", true);
    await setInterested(ALICE, "ab:lorde", true);
    await setSeen(ALICE, "ab:lorde", false);
    expect((await getMarks(ALICE)).events).toEqual({ "ab:lorde": { seen: false, interested: true } });
    const { rows } = await getDb().execute<{ n: number }>(sql`select count(*)::int as n from user_event_marks`);
    expect(rows[0].n).toBe(1); // tapping 3 times: still one row (primary key user_id + event_id)
  });

  it("keeps each user's marks apart", async () => {
    await setSeen(ALICE, "ab:lorde", true);
    expect((await getMarks(BOB)).events).toEqual({});
  });

  it("rejects an event that doesn't exist (foreign key)", async () => {
    await expect(setSeen(ALICE, "nope:123", true)).rejects.toThrow();
  });

  it("like / dislike: one reaction per artist, matched ignoring case, null clears it", async () => {
    await setArtistReaction(ALICE, "Lorde", "like");
    await setArtistReaction(ALICE, " LORDE ", "dislike"); // the same artist: replaces the like
    expect((await getMarks(ALICE)).artists).toEqual({ lorde: "dislike" });
    await setArtistReaction(ALICE, "lorde", null);
    expect((await getMarks(ALICE)).artists).toEqual({});
  });

  it("markPageSeen: marks every event seen, except the ones the user is interested in", async () => {
    await setInterested(ALICE, "ab:jazz-night", true);
    await setSeen(ALICE, "botanique:two-nights", false); // an existing row, not interested
    await markPageSeen(ALICE, ["ab:lorde", "ab:jazz-night", "botanique:two-nights", "ab:lorde"]);
    expect((await getMarks(ALICE)).events).toEqual({
      "ab:lorde": { seen: true, interested: false },
      "ab:jazz-night": { seen: false, interested: true }, // decision 6: stays in "new events"
      "botanique:two-nights": { seen: true, interested: false },
    });
  });

  describe("every date of a show (same venue + exact same title)", () => {
    const FUTURE = "2099-01-20";
    const addEvent = async (id: string, venue: string, title: string, opts: { language?: string; lastDate?: string } = {}) => {
      await getDb().execute(sql`
        insert into events (id, venue_code, category, location_venue, city, last_date)
        values (${id}, ${venue}, 'concert', ${venue}, 'Brussels', ${opts.lastDate ?? FUTURE})`);
      await getDb().execute(sql`
        insert into event_translations (event_id, language, title, url)
        values (${id}, ${opts.language ?? "en"}, ${title}, 'https://example.com')`);
    };
    const seenIds = async (userId = ALICE) =>
      Object.entries((await getMarks(userId)).events)
        .filter(([, m]) => m.seen)
        .map(([id]) => id)
        .sort();
    const reimport = () => importEvents({ dir: "test/fixtures/scraped" });

    beforeEach(async () => {
      await addEvent("ab:bart-20", "ab", "Bart Peeters");
      await addEvent("ab:bart-22", "ab", "Bart Peeters");
    });

    it("seen applies to the other dates, and is answered to the browser", async () => {
      expect((await setSeen(ALICE, "ab:bart-20", true)).sort()).toEqual(["ab:bart-20", "ab:bart-22"]);
      expect(await seenIds()).toEqual(["ab:bart-20", "ab:bart-22"]);
      expect(await seenIds(BOB)).toEqual([]);
    });

    it("not seen applies to the other dates too, whichever date is tapped", async () => {
      await setSeen(ALICE, "ab:bart-20", true);
      await setSeen(ALICE, "ab:bart-22", false);
      expect(await seenIds()).toEqual([]);
    });

    it("another venue, another title or another language's title is another show", async () => {
      await addEvent("botanique:bart", "botanique", "Bart Peeters");
      await addEvent("ab:bart-extra", "ab", "Bart Peeters & friends");
      await addEvent("ab:bart-fr", "ab", "Bart Peeters", { language: "fr" });
      await setSeen(ALICE, "ab:bart-20", true);
      expect(await seenIds()).toEqual(["ab:bart-20", "ab:bart-22"]);
    });

    it("page seen / not seen applies to the dates on other pages; an interested date stays new", async () => {
      await addEvent("ab:bart-23", "ab", "Bart Peeters");
      await setInterested(ALICE, "ab:bart-23", true);
      expect((await markPageSeen(ALICE, ["ab:bart-20"])).sort()).toEqual(["ab:bart-20", "ab:bart-22"]);
      expect(await seenIds()).toEqual(["ab:bart-20", "ab:bart-22"]);
      await markPageNotSeen(ALICE, ["ab:bart-20"]);
      expect(await seenIds()).toEqual([]);
    });

    it("the import marks a date added later (or the show moved) as seen, keeps what the user chose", async () => {
      await setSeen(ALICE, "ab:bart-20", true);
      await addEvent("ab:bart-moved", "ab", "Bart Peeters");
      await addEvent("ab:bart-liked", "ab", "Bart Peeters");
      await setInterested(ALICE, "ab:bart-liked", true);
      await reimport();
      expect(await seenIds()).toEqual(["ab:bart-20", "ab:bart-22", "ab:bart-moved"]);
      expect(await seenIds(BOB)).toEqual([]);
    });

    it("the artist back after the seen show is over: new again", async () => {
      await setSeen(ALICE, "ab:bart-20", true);
      await getDb().execute(sql`update events set last_date = '2020-01-20' where id in ('ab:bart-20', 'ab:bart-22')`);
      await addEvent("ab:bart-next-tour", "ab", "Bart Peeters");
      await reimport();
      expect(await seenIds()).toEqual(["ab:bart-20", "ab:bart-22"]);
    });
  });

  it("markPageSeen with no events does nothing", async () => {
    await markPageSeen(ALICE, []);
    expect((await getMarks(ALICE)).events).toEqual({});
  });

  it("markPageNotSeen: every event of the page back to not seen, interested ones included; other events untouched", async () => {
    await markPageSeen(ALICE, ["ab:lorde", "ab:jazz-night"]);
    await setSeen(ALICE, "botanique:two-nights", true);
    await setInterested(ALICE, "ab:jazz-night", true);
    await setSeen(ALICE, "ab:jazz-night", true);
    await setSeen(BOB, "ab:lorde", true);
    await markPageNotSeen(ALICE, ["ab:lorde", "ab:jazz-night"]);
    expect((await getMarks(ALICE)).events).toEqual({
      "ab:lorde": { seen: false, interested: false },
      "ab:jazz-night": { seen: false, interested: true },
      "botanique:two-nights": { seen: true, interested: false }, // not on the page
    });
    expect((await getMarks(BOB)).events["ab:lorde"].seen).toBe(true); // another user
  });

  it("markPageNotSeen with no events does nothing", async () => {
    await markPageNotSeen(ALICE, []);
    expect((await getMarks(ALICE)).events).toEqual({});
  });

  it("deleting the user deletes their marks (cascade)", async () => {
    await setSeen(ALICE, "ab:lorde", true);
    await setArtistReaction(ALICE, "Lorde", "like");
    await getDb().execute(sql`delete from users where id = ${ALICE}`);
    const { rows } = await getDb().execute<{ n: number }>(
      sql`select (select count(*) from user_event_marks) + (select count(*) from user_artist_reactions) as n`,
    );
    expect(Number(rows[0].n)).toBe(0);
  });
});
