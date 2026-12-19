// Integration tests: they use the real test database (bel_events_test, see .env.test and test/global-setup.ts).
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { importEvents } from "@/lib/import/import-events";
import { resetDatabase } from "../../../test/db";
import { getMarks, markPageNotSeen, markPageSeen, setArtistReaction, setInterested, setSeen } from "./marks";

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
    expect(await getMarks(ALICE)).toEqual({ events: {}, artists: {}, yourArtists: [] });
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
