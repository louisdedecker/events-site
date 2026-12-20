// Integration tests: they use the real test database (bel_events_test, see .env.test and test/global-setup.ts).
import { sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { getMarks, setInterested } from "@/lib/marks/marks";
import { resetDatabase } from "../../../test/db";
import { addToArtistList, clearArtistList, getArtistList, removeFromArtistList, setArtistReaction } from "./artist-lists";

const ALICE = "user-alice";
const BOB = "user-bob";
const bands = (n: number) => Array.from({ length: n }, (_, i) => `band ${i}`);
const countOf = async (table: string) =>
  (await getDb().execute<{ n: number }>(sql`select count(*)::int as n from ${sql.identifier(table)}`)).rows[0].n;

beforeEach(async () => {
  await resetDatabase();
  await getDb().insert(users).values([
    { id: ALICE, name: "", email: "alice@example.com" },
    { id: BOB, name: "", email: "bob@example.com" },
  ]);
});

describe("liked / disliked lists (database)", () => {
  it("adds names as typed, lists them A to Z, counts the new ones", async () => {
    expect(await addToArtistList(ALICE, "like", ["moby", "Étienne Daho", "Zaz"])).toBe(3);
    expect(await addToArtistList(ALICE, "like", ["Zaz", "Angèle"])).toBe(1);
    expect(await addToArtistList(ALICE, "like", [])).toBe(0);
    expect(await getArtistList(ALICE, "like")).toEqual(["Angèle", "Étienne Daho", "moby", "Zaz"]);
    expect(await getArtistList(ALICE, "dislike")).toEqual([]);
  });

  it("a name of the other list moves", async () => {
    await addToArtistList(ALICE, "like", ["Angèle", "Korn"]);
    expect(await addToArtistList(ALICE, "dislike", ["angele"])).toBe(1);
    expect(await getArtistList(ALICE, "like")).toEqual(["Korn"]);
    expect(await getArtistList(ALICE, "dislike")).toEqual(["angele"]);
  });

  it("the same artist again: the spelling is replaced, no duplicate; twice in one paste: the first spelling", async () => {
    await addToArtistList(ALICE, "like", ["black keys"]);
    expect(await addToArtistList(ALICE, "like", ["The Black Keys", "BLACK KEYS"])).toBe(0);
    expect(await getArtistList(ALICE, "like")).toEqual(["The Black Keys"]);
  });

  it("two users share the artists row, each with their own spelling and list", async () => {
    await addToArtistList(ALICE, "like", ["Korn"]);
    await addToArtistList(BOB, "dislike", ["KoЯn"]);
    expect(await countOf("artists")).toBe(1);
    await removeFromArtistList(ALICE, "like", "korn");
    expect(await getArtistList(ALICE, "like")).toEqual([]);
    expect(await getArtistList(BOB, "dislike")).toEqual(["KoЯn"]);
  });

  it("removing from a list leaves an artist that moved to the other one", async () => {
    await addToArtistList(ALICE, "dislike", ["Korn"]);
    await removeFromArtistList(ALICE, "like", "Korn"); // an old page still showed it as liked
    expect(await getArtistList(ALICE, "dislike")).toEqual(["Korn"]);
  });

  it("clears one list of one user", async () => {
    await addToArtistList(ALICE, "like", ["Korn", "Moby"]);
    await addToArtistList(ALICE, "dislike", ["Lorde"]);
    await addToArtistList(BOB, "like", ["Korn"]);
    await clearArtistList(ALICE, "like");
    expect(await getArtistList(ALICE, "like")).toEqual([]);
    expect(await getArtistList(ALICE, "dislike")).toEqual(["Lorde"]);
    expect(await getArtistList(BOB, "like")).toEqual(["Korn"]);
  });

  it("the thumbs write the same lists", async () => {
    await addToArtistList(ALICE, "like", ["the black keys"]);
    await setArtistReaction(ALICE, " Black Keys ", "dislike");
    expect(await getArtistList(ALICE, "like")).toEqual([]);
    expect(await getArtistList(ALICE, "dislike")).toEqual(["Black Keys"]);
    await setArtistReaction(ALICE, "The Black Keys", null);
    expect(await getArtistList(ALICE, "dislike")).toEqual([]);
  });

  it("the limit counts both lists: nothing is added above it, a thumb is refused", async () => {
    await addToArtistList(ALICE, "like", bands(1999));
    expect(await addToArtistList(ALICE, "dislike", ["Korn", "Moby", "band 1"])).toBe("tooMany");
    expect(await getArtistList(ALICE, "dislike")).toEqual([]);
    expect(await getArtistList(ALICE, "like")).toHaveLength(1999);
    expect(await countOf("artists")).toBe(1999);
    await setArtistReaction(ALICE, "Korn", "like");
    expect(await setArtistReaction(ALICE, "Moby", "like")).toBe("tooMany");
    // at the limit, an artist already listed can still move
    expect(await addToArtistList(ALICE, "dislike", ["Korn"])).toBe(1);
    await setArtistReaction(ALICE, "Korn", "like");
    expect(await getArtistList(ALICE, "like")).toHaveLength(2000);
    expect(await addToArtistList(BOB, "like", bands(2001))).toBe("tooMany");
  });

  it("deleting the user deletes their lists, the artists stay", async () => {
    await addToArtistList(ALICE, "like", ["Korn"]);
    await getDb().execute(sql`delete from users where id = ${ALICE}`);
    expect(await countOf("user_artist_reactions")).toBe(0);
    expect(await countOf("artists")).toBe(1);
  });
});

describe("disliking an artist marks their events seen", () => {
  async function addEvent(id: string, title: string, artists: string[], opts: { category?: string; date?: string } = {}) {
    const date = opts.date ?? "2099-01-20";
    await getDb().execute(sql`
      insert into events (id, venue_code, category, location_venue, city, last_date)
      values (${id}, 'ab', ${opts.category ?? "concert"}, 'AB', 'Brussels', ${date})`);
    await getDb().execute(sql`
      insert into event_translations (event_id, language, title, url) values (${id}, 'en', ${title}, 'https://example.com')`);
    const participants = artists.length ? JSON.stringify(artists.map((name) => ({ name }))) : null;
    await getDb().execute(sql`
      insert into sessions (event_id, position, start_raw, date, status, participants)
      values (${id}, 0, ${date}, ${date}, 'available', ${participants}::jsonb)`);
  }
  const seen = async (userId = ALICE) =>
    Object.entries((await getMarks(userId)).events).filter(([, m]) => m.seen).map(([id]) => id).sort();

  beforeEach(async () => {
    await getDb().execute(sql`
      insert into venues (code, name, source_url, categories) values ('ab', 'AB', 'https://example.com', '{concert}')`);
    await addEvent("keys", "The Black Keys", ["Support", "The Black Keys"]);
    await addEvent("keys-date-2", "The Black Keys", []); // another date of the show
    await addEvent("title", "Angèle", []); // a concert without participants: its title is the artist
    await addEvent("tribute", "Black Keys Tribute", ["Black Keys Tribute"]);
    await addEvent("play", "Angele", [], { category: "theatre" });
    await addEvent("past", "Old tour", ["The Black Keys"], { date: "2020-01-20" });
  });

  it("every date of their upcoming shows, for this user only", async () => {
    await addToArtistList(ALICE, "dislike", ["black keys", "ANGELE"]);
    expect(await seen()).toEqual(["keys", "keys-date-2", "title"]);
    expect(await seen(BOB)).toEqual([]);
  });

  it("the interested ones stay as they are", async () => {
    await setInterested(ALICE, "keys", true);
    await addToArtistList(ALICE, "dislike", ["black keys"]);
    expect((await getMarks(ALICE)).events).toEqual({
      keys: { seen: false, interested: true },
      "keys-date-2": { seen: true, interested: false },
    });
  });

  it("the liked list marks nothing; removing or clearing doesn't un-see", async () => {
    await addToArtistList(ALICE, "like", ["black keys"]);
    expect(await seen()).toEqual([]);
    await addToArtistList(ALICE, "dislike", ["black keys", "Angèle"]);
    await removeFromArtistList(ALICE, "dislike", "Angèle");
    await clearArtistList(ALICE, "dislike");
    expect(await seen()).toEqual(["keys", "keys-date-2", "title"]);
  });

  it("over the limit: nothing is marked", async () => {
    await addToArtistList(ALICE, "like", bands(2000));
    expect(await addToArtistList(ALICE, "dislike", ["black keys"])).toBe("tooMany");
    expect(await seen()).toEqual([]);
  });

  describe("an event where a liked artist plays too stays new", () => {
    beforeEach(async () => {
      await addEvent("fest", "Summer Fest", ["The Black Keys", "Zaz"]);
      await addEvent("fest-date-2", "Summer Fest", ["The Black Keys"]); // Zaz doesn't play that day
      await addToArtistList(ALICE, "like", ["zaz"]);
    });

    it("from a pasted list, with its other dates; another user's like doesn't count", async () => {
      await addToArtistList(ALICE, "dislike", ["black keys"]);
      expect(await seen()).toEqual(["keys", "keys-date-2"]);
      await addToArtistList(BOB, "dislike", ["black keys"]);
      expect(await seen(BOB)).toEqual(["fest", "fest-date-2", "keys", "keys-date-2"]);
    });

    it("also when only another date of the show has the liked artist", async () => {
      await addEvent("gala", "Gala", ["Korn"]);
      await addEvent("gala-date-2", "Gala", ["Zaz"]);
      await addToArtistList(ALICE, "dislike", ["Korn"]);
      expect(await seen()).toEqual([]);
    });

    it("from a thumb on another card", async () => {
      const ids = await setArtistReaction(ALICE, "The Black Keys", "dislike", "keys");
      expect([...ids].sort()).toEqual(["keys", "keys-date-2"]);
      expect(await seen()).toEqual(["keys", "keys-date-2"]);
    });

    it("except the show whose card was tapped, every date", async () => {
      const ids = await setArtistReaction(ALICE, "The Black Keys", "dislike", "fest-date-2");
      expect([...ids].sort()).toEqual(["fest", "fest-date-2", "keys", "keys-date-2"]);
      expect(await seen()).toEqual(["fest", "fest-date-2", "keys", "keys-date-2"]);
    });

    it("an artist that moves from liked to disliked no longer protects it", async () => {
      await addToArtistList(ALICE, "dislike", ["black keys", "Zaz"]); // both in one paste
      expect(await seen()).toEqual(["fest", "fest-date-2", "keys", "keys-date-2"]);
      await addToArtistList(BOB, "like", ["Zaz", "The Black Keys"]);
      await setArtistReaction(BOB, "Zaz", "dislike"); // The Black Keys still protect it
      expect(await seen(BOB)).toEqual([]);
      await setArtistReaction(BOB, "The Black Keys", "dislike");
      expect(await seen(BOB)).toEqual(["fest", "fest-date-2", "keys", "keys-date-2"]);
    });
  });

  describe("with a thumb on a card", () => {
    beforeEach(() => addEvent("keys-acoustic", "An evening with Dan and Patrick", ["black keys"])); // a different show

    it("every upcoming show of the artist, every date; the ids are answered to the browser", async () => {
      const ids = await setArtistReaction(ALICE, "The Black Keys", "dislike", "keys");
      expect([...ids].sort()).toEqual(["keys", "keys-acoustic", "keys-date-2"]);
      expect(await seen()).toEqual(["keys", "keys-acoustic", "keys-date-2"]);
      expect(await seen(BOB)).toEqual([]);
    });

    it("the interested ones stay, except the show tapped (every date)", async () => {
      for (const id of ["keys", "keys-date-2", "keys-acoustic"]) await setInterested(ALICE, id, true);
      const ids = await setArtistReaction(ALICE, "The Black Keys", "dislike", "keys");
      expect([...ids].sort()).toEqual(["keys", "keys-date-2"]);
      expect((await getMarks(ALICE)).events).toEqual({
        keys: { seen: true, interested: true },
        "keys-date-2": { seen: true, interested: true },
        "keys-acoustic": { seen: false, interested: true },
      });
    });

    it("a like marks nothing; taking the thumb off doesn't un-see", async () => {
      expect(await setArtistReaction(ALICE, "The Black Keys", "like", "keys")).toEqual([]);
      expect(await seen()).toEqual([]);
      await setArtistReaction(ALICE, "The Black Keys", "dislike", "keys");
      expect(await setArtistReaction(ALICE, "The Black Keys", null, "keys")).toEqual([]);
      expect(await seen()).toEqual(["keys", "keys-acoustic", "keys-date-2"]);
    });

    it("over the limit: refused, nothing is marked, not even the show tapped", async () => {
      await addToArtistList(ALICE, "like", bands(2000));
      expect(await setArtistReaction(ALICE, "The Black Keys", "dislike", "keys")).toBe("tooMany");
      expect(await getArtistList(ALICE, "dislike")).toEqual([]);
      expect(await seen()).toEqual([]);
    });
  });
});
