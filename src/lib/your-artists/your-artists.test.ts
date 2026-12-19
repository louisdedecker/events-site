// Integration tests: they use the real test database (bel_events_test, see .env.test and test/global-setup.ts).
import { sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { resetDatabase } from "../../../test/db";
import { addYourArtists, getYourArtists, removeYourArtist } from "./your-artists";

const ALICE = "user-alice";
const BOB = "user-bob";
const artistRows = async () => (await getDb().execute<{ n: number }>(sql`select count(*)::int as n from artists`)).rows[0].n;

describe("your artists (database)", () => {
  beforeEach(async () => {
    await resetDatabase();
    await getDb().insert(users).values([
      { id: ALICE, name: "", email: "alice@example.com" },
      { id: BOB, name: "", email: "bob@example.com" },
    ]);
  });

  it("adds names once and lists them A to Z", async () => {
    expect(await addYourArtists(ALICE, ["moby", "korn"])).toBe(2);
    expect(await addYourArtists(ALICE, ["korn", "angele"])).toBe(1);
    expect(await addYourArtists(ALICE, [])).toBe(0);
    expect(await getYourArtists(ALICE)).toEqual(["angele", "korn", "moby"]);
  });

  it("two users with the same artist share one artists row, their lists stay apart", async () => {
    await addYourArtists(ALICE, ["korn"]);
    expect(await addYourArtists(BOB, ["korn", "moby"])).toBe(2);
    expect(await artistRows()).toBe(2);
    await removeYourArtist(ALICE, "Korn");
    expect(await getYourArtists(ALICE)).toEqual([]);
    expect(await getYourArtists(BOB)).toEqual(["korn", "moby"]);
  });

  it("over the limit: nothing is added", async () => {
    await addYourArtists(ALICE, Array.from({ length: 1999 }, (_, i) => `band ${i}`));
    expect(await addYourArtists(ALICE, ["korn", "moby"])).toBe("tooMany");
    expect(await getYourArtists(ALICE)).toHaveLength(1999);
    expect(await artistRows()).toBe(1999);
  });

  it("deleting the user deletes their list", async () => {
    await addYourArtists(ALICE, ["korn"]);
    await getDb().execute(sql`delete from users where id = ${ALICE}`);
    const { rows } = await getDb().execute<{ n: number }>(sql`select count(*)::int as n from user_artists`);
    expect(rows[0].n).toBe(0);
  });
});
