// A user's liked and disliked artists (feature 004): one state per artist. The thumbs on the cards and the lists in the
// profile both write here. A dislike never changes "seen": that is about an event the user looked at (M10).
// Like lib/marks/marks.ts: plain functions that take a userId and never check WHO is calling, the caller (Server
// Action, page) checks the session first.
import { and, count, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { artists, userArtistReactions } from "@/db/schema";
import type { Reaction } from "@/lib/marks/types";
import { artistMatchKey, YOUR_ARTISTS_LIMITS } from "./names";

type Db = ReturnType<typeof getDb>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** The names of one list, as the user typed them, A to Z. */
export async function getArtistList(userId: string, list: Reaction): Promise<string[]> {
  const rows = await getDb()
    .select({ name: userArtistReactions.artistName })
    .from(userArtistReactions)
    .where(and(eq(userArtistReactions.userId, userId), eq(userArtistReactions.reaction, list)));
  return aToZ(rows.map((r) => r.name));
}

/** Sorted here: PostgreSQL's order depends on the server's locale ("Étienne" after "Zaz" on Alpine). */
function aToZ(names: string[]): string[] {
  return names.sort(new Intl.Collator("en").compare);
}

/** Every artist of the user: match key → like / dislike, what the cards and the filter look names up in. */
export async function getArtistReactions(userId: string): Promise<Record<string, Reaction>> {
  const rows = await getDb()
    .select({ key: artists.matchKey, reaction: userArtistReactions.reaction })
    .from(userArtistReactions)
    .innerJoin(artists, eq(artists.id, userArtistReactions.artistId))
    .where(eq(userArtistReactions.userId, userId));
  return Object.fromEntries(rows.map((r) => [r.key, r.reaction]));
}

/** The user's answer to "move these artists from the other list?" */
export type MoveAnswer = "yes" | "no";

/**
 * Adds names (from parseArtistNames) to a list. Artists that are in the other list never move silently (M4): without
 * an answer nothing is changed and their names come back, as written in that list; "yes" moves them, "no" leaves them
 * there and adds the rest. Returns how many are new in this list, or "tooMany" (nothing is changed).
 */
export async function addToArtistList(
  userId: string,
  list: Reaction,
  names: string[],
  move?: MoveAnswer,
): Promise<number | "tooMany" | { inOtherList: string[] }> {
  const byKey = new Map<string, string>();
  for (const name of names) {
    const key = artistMatchKey(name);
    if (key && !byKey.has(key)) byKey.set(key, name.trim()); // twice in one paste: the first spelling
  }
  if (byKey.size === 0) return 0;
  if (byKey.size > YOUR_ARTISTS_LIMITS.artists) return "tooMany";
  return withinLimit(async (tx) => {
    const listed = await tx
      .select({ key: artists.matchKey, name: userArtistReactions.artistName, reaction: userArtistReactions.reaction })
      .from(userArtistReactions)
      .innerJoin(artists, eq(artists.id, userArtistReactions.artistId))
      .where(eq(userArtistReactions.userId, userId));
    const pasted = listed.filter((r) => byKey.has(r.key));
    const inOther = pasted.filter((r) => r.reaction !== list);
    if (inOther.length > 0 && !move) {
      // too many whatever the answer: say it now, don't ask first
      if (listed.length + byKey.size - pasted.length > YOUR_ARTISTS_LIMITS.artists) throw new TooManyArtists();
      return { inOtherList: aToZ(inOther.map((r) => r.name)) };
    }
    if (move === "no") for (const { key } of inOther) byKey.delete(key);
    return byKey.size > 0 ? upsertReactions(tx, userId, list, byKey) : 0;
  });
}

/**
 * A thumb on a card: puts the artist in that list, null takes it off. "tooMany": above the limit, nothing is
 * changed.
 */
export async function setArtistReaction(
  userId: string,
  name: string,
  reaction: Reaction | null,
): Promise<"ok" | "tooMany"> {
  const key = artistMatchKey(name);
  if (!key) throw new Error("empty artist name");
  if (reaction === null) {
    await removeReaction(userId, key);
    return "ok";
  }
  const saved = await withinLimit((tx) => upsertReactions(tx, userId, reaction, new Map([[key, name.trim()]])));
  return saved === "tooMany" ? "tooMany" : "ok";
}

/** Takes one artist off a list (not off the other one, if it moved there meanwhile). */
export async function removeFromArtistList(userId: string, list: Reaction, name: string) {
  await removeReaction(userId, artistMatchKey(name), list);
}

/** Empties one list. */
export async function clearArtistList(userId: string, list: Reaction) {
  await getDb()
    .delete(userArtistReactions)
    .where(and(eq(userArtistReactions.userId, userId), eq(userArtistReactions.reaction, list)));
}

class TooManyArtists extends Error {
  message = `more than ${YOUR_ARTISTS_LIMITS.artists} artists`;
}

/** Runs the changes in one transaction; above the limit of artists they are all undone and the answer is "tooMany". */
async function withinLimit<T>(change: (tx: Tx) => Promise<T>): Promise<T | "tooMany"> {
  try {
    return await getDb().transaction(change);
  } catch (err) {
    if (err instanceof TooManyArtists) return "tooMany";
    throw err;
  }
}

/** The `artists` row stays: other users may have it. */
async function removeReaction(userId: string, key: string, list?: Reaction) {
  const artist = getDb().select({ id: artists.id }).from(artists).where(eq(artists.matchKey, key));
  await getDb()
    .delete(userArtistReactions)
    .where(
      and(
        eq(userArtistReactions.userId, userId),
        inArray(userArtistReactions.artistId, artist),
        list && eq(userArtistReactions.reaction, list),
      ),
    );
}

/** Writes the reactions (match key → name). Returns how many artists didn't have this reaction yet. */
async function upsertReactions(tx: Tx, userId: string, reaction: Reaction, byKey: Map<string, string>): Promise<number> {
  // an artist another user has already: its row is reused
  await tx.insert(artists).values([...byKey].map(([matchKey, name]) => ({ matchKey, name }))).onConflictDoNothing();
  const rows = await tx
    .select({ id: artists.id, key: artists.matchKey, before: userArtistReactions.reaction })
    .from(artists)
    .leftJoin(userArtistReactions, and(eq(userArtistReactions.artistId, artists.id), eq(userArtistReactions.userId, userId)))
    .where(inArray(artists.matchKey, [...byKey.keys()]));
  await tx
    .insert(userArtistReactions)
    .values(rows.map((r) => ({ userId, artistId: r.id, artistName: byKey.get(r.key)!, reaction })))
    .onConflictDoUpdate({
      target: [userArtistReactions.userId, userArtistReactions.artistId],
      // "excluded" = the row this INSERT wanted to add
      set: { reaction, artistName: sql`excluded.artist_name`, updatedAt: new Date() },
    });
  // only when the lists grew: at the limit, an artist can still move or get another spelling
  if (rows.some((r) => r.before === null)) {
    const [{ total }] = await tx
      .select({ total: count() })
      .from(userArtistReactions)
      .where(eq(userArtistReactions.userId, userId));
    if (total > YOUR_ARTISTS_LIMITS.artists) throw new TooManyArtists(); // a throw undoes the whole transaction
  }
  return rows.filter((r) => r.before !== reaction).length;
}
