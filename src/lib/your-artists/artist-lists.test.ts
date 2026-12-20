// Integration tests: they use the real test database (bel_events_test, see .env.test and test/global-setup.ts).
import { sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { getMarks, setInterested, setSeen } from "@/lib/marks/marks";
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

  describe("a name that is in the other list", () => {
    beforeEach(async () => {
      await addToArtistList(ALICE, "dislike", ["The Black Keys", "Korn", "Angèle"]);
    });

    it("is asked about, with the spelling of that list, and nothing is written", async () => {
      const asked = await addToArtistList(ALICE, "like", ["korn", "Moby", "the black keys"]);
      expect(asked).toEqual({ inOtherList: ["Korn", "The Black Keys"] });
      expect(await getArtistList(ALICE, "like")).toEqual([]);
      expect(await getArtistList(ALICE, "dislike")).toEqual(["Angèle", "Korn", "The Black Keys"]);
      expect(await countOf("artists")).toBe(3);
    });

    it("yes: it moves, as typed now, with the rest", async () => {
      expect(await addToArtistList(ALICE, "like", ["black keys", "Moby"], "yes")).toBe(2);
      expect(await getArtistList(ALICE, "like")).toEqual(["black keys", "Moby"]);
      expect(await getArtistList(ALICE, "dislike")).toEqual(["Angèle", "Korn"]);
    });

    it("no: it stays as it was, the rest is added", async () => {
      expect(await addToArtistList(ALICE, "like", ["black keys", "Moby"], "no")).toBe(1);
      expect(await addToArtistList(ALICE, "like", ["black keys"], "no")).toBe(0);
      expect(await getArtistList(ALICE, "like")).toEqual(["Moby"]);
      expect(await getArtistList(ALICE, "dislike")).toEqual(["Angèle", "Korn", "The Black Keys"]);
    });

    it("is not asked about for another user, or for a name already in this list", async () => {
      expect(await addToArtistList(BOB, "like", ["Korn"])).toBe(1);
      expect(await addToArtistList(ALICE, "dislike", ["korn", "Moby"])).toBe(1);
    });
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
    // "band 1" is liked, but no question: too many whatever the answer
    for (const move of [undefined, "yes", "no"] as const) {
      expect(await addToArtistList(ALICE, "dislike", ["Korn", "Moby", "band 1"], move)).toBe("tooMany");
    }
    expect(await getArtistList(ALICE, "dislike")).toEqual([]);
    expect(await getArtistList(ALICE, "like")).toHaveLength(1999);
    expect(await countOf("artists")).toBe(1999);
    await setArtistReaction(ALICE, "Korn", "like");
    expect(await setArtistReaction(ALICE, "Moby", "like")).toBe("tooMany");
    // at the limit, an artist already listed can still move
    expect(await addToArtistList(ALICE, "dislike", ["Korn"])).toEqual({ inOtherList: ["Korn"] });
    expect(await addToArtistList(ALICE, "dislike", ["Korn"], "yes")).toBe(1);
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

describe("seen and disliked are not linked", () => {
  // The Black Keys play the three events: one not marked, one seen, one the user is interested in
  const marks = { seen: { seen: true, interested: false }, interested: { seen: false, interested: true } };

  beforeEach(async () => {
    await getDb().execute(sql`
      insert into venues (code, name, source_url, categories) values ('ab', 'AB', 'https://example.com', '{concert}')`);
    for (const id of ["new", "seen", "interested"]) {
      await getDb().execute(sql`
        insert into events (id, venue_code, category, location_venue, city, last_date)
        values (${id}, 'ab', 'concert', 'AB', 'Brussels', '2099-01-20')`);
      await getDb().execute(sql`
        insert into event_translations (event_id, language, title, url)
        values (${id}, 'en', ${`The Black Keys: ${id}`}, 'https://example.com')`);
      await getDb().execute(sql`
        insert into sessions (event_id, position, start_raw, date, status, participants)
        values (${id}, 0, '2099-01-20', '2099-01-20', 'available', '[{"name": "The Black Keys"}]'::jsonb)`);
    }
    await setSeen(ALICE, "seen", true);
    await setInterested(ALICE, "interested", true);
  });

  it("a dislike from a thumb leaves the marks as they are, taking it off too", async () => {
    expect(await setArtistReaction(ALICE, "The Black Keys", "dislike")).toBe("ok");
    expect(await getMarks(ALICE)).toEqual({ events: marks, artists: { blackkeys: "dislike" } });
    expect(await setArtistReaction(ALICE, "The Black Keys", null)).toBe("ok");
    expect(await getMarks(ALICE)).toEqual({ events: marks, artists: {} });
  });

  it("a dislike from a pasted list leaves the marks as they are", async () => {
    await addToArtistList(ALICE, "dislike", ["black keys"]);
    expect(await getMarks(ALICE)).toEqual({ events: marks, artists: { blackkeys: "dislike" } });
  });
});
