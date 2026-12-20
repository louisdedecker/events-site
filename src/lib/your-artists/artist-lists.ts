// A user's liked and disliked artists (feature 004): one state per artist. The thumbs on the cards and the lists in the
// profile both write here. Like lib/marks/marks.ts: plain functions that take a userId and never check WHO is calling,
// the caller (Server Action, page) checks the session first.
import { and, count, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { artists, events, eventTranslations, sessions, userArtistReactions } from "@/db/schema";
import { eventArtists } from "@/lib/marks/artists";
import { markSeenUnlessInterested, setShowSeen } from "@/lib/marks/same-show";
import type { Reaction } from "@/lib/marks/types";
import type { Event } from "@/types/events-entities";
import { artistMatchKey, YOUR_ARTISTS_LIMITS } from "./names";

type Db = ReturnType<typeof getDb>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** The names of one list, as the user typed them, A to Z. */
export async function getArtistList(userId: string, list: Reaction): Promise<string[]> {
  const rows = await getDb()
    .select({ name: userArtistReactions.artistName })
    .from(userArtistReactions)
    .where(and(eq(userArtistReactions.userId, userId), eq(userArtistReactions.reaction, list)));
  // sorted here: PostgreSQL's order depends on the server's locale ("Étienne" after "Zaz" on Alpine)
  return rows.map((r) => r.name).sort(new Intl.Collator("en").compare);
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

/**
 * Adds names (from parseArtistNames) to a list; one that was in the other list moves. Disliked: the upcoming events of
 * those artists become seen (markDislikedSeen). Returns how many are new in this list, or "tooMany" (nothing is
 * changed).
 */
export async function addToArtistList(userId: string, list: Reaction, names: string[]): Promise<number | "tooMany"> {
  const byKey = new Map<string, string>();
  for (const name of names) {
    const key = artistMatchKey(name);
    if (key && !byKey.has(key)) byKey.set(key, name.trim()); // twice in one paste: the first spelling
  }
  if (byKey.size === 0) return 0;
  if (byKey.size > YOUR_ARTISTS_LIMITS.artists) return "tooMany";
  return withinLimit(async (tx) => {
    const added = await upsertReactions(tx, userId, list, byKey);
    if (list === "dislike") await markDislikedSeen(tx, userId, byKey);
    return added;
  });
}

/**
 * A thumb on a card: puts the artist in that list, null takes it off. Disliked: the artist's upcoming events become
 * seen (markDislikedSeen says which ones stay); the show of `tappedEvent` (the card) always does. Returns the ids of the events
 * marked seen, so the browser can update their cards, or "tooMany" (nothing is changed).
 */
export async function setArtistReaction(
  userId: string,
  name: string,
  reaction: Reaction | null,
  tappedEvent?: string,
): Promise<string[] | "tooMany"> {
  const key = artistMatchKey(name);
  if (!key) throw new Error("empty artist name");
  if (reaction === null) {
    await removeReaction(userId, key);
    return [];
  }
  const byKey = new Map([[key, name.trim()]]);
  return withinLimit(async (tx) => {
    await upsertReactions(tx, userId, reaction, byKey);
    if (reaction === "like") return [];
    const marked = await markDislikedSeen(tx, userId, byKey);
    const tapped = tappedEvent ? await setShowSeen(tx, userId, tappedEvent, true) : [];
    return [...new Set([...marked, ...tapped])];
  });
}

/** Takes one artist off a list (not off the other one, if it moved there meanwhile). */
export async function removeFromArtistList(userId: string, list: Reaction, name: string) {
  await removeReaction(userId, artistMatchKey(name), list);
}

/** Empties one list. The events marked seen stay seen. */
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

/**
 * Marks the upcoming events of these disliked artists (match keys) seen, with their other dates. Left as they are: the
 * interested ones, and the shows where an artist the user likes plays too. Called after the reactions are written: an
 * artist that just moved from liked to disliked is not a liked one any more. Returns the ids of the events marked.
 */
async function markDislikedSeen(tx: Tx, userId: string, disliked: { has(key: string): boolean }): Promise<string[]> {
  const likedRows = await tx
    .select({ key: artists.matchKey })
    .from(userArtistReactions)
    .innerJoin(artists, eq(artists.id, userArtistReactions.artistId))
    .where(and(eq(userArtistReactions.userId, userId), eq(userArtistReactions.reaction, "like")));
  const liked = new Set(likedRows.map((r) => r.key));
  const upcoming = await upcomingEventArtists(tx);
  const eventsOf = (keys: { has(key: string): boolean }) =>
    upcoming.filter((e) => e.artistKeys.some((key) => keys.has(key))).map((e) => e.id);
  return markSeenUnlessInterested(tx, userId, eventsOf(disliked), eventsOf(liked));
}

/**
 * The upcoming events with the match keys of their artists, one row per language (the title can be the artist).
 * Compared in TypeScript (~900 events), with the same eventArtists + artistMatchKey as the filter: the rule is written
 * once.
 */
async function upcomingEventArtists(tx: Tx): Promise<{ id: string; artistKeys: string[] }[]> {
  const { rows } = await tx.execute<{ id: string } & Pick<Event, "category" | "title" | "sessions">>(sql`
    select e.id, e.category, t.title, coalesce(
      (select jsonb_agg(jsonb_build_object('participants', s.participants))
       from ${sessions} s where s.event_id = e.id and s.participants is not null), '[]') as sessions
    from ${events} e join ${eventTranslations} t on t.event_id = e.id
    where e.last_date >= current_date`);
  return rows.map((e) => ({ id: e.id, artistKeys: eventArtists(e).map((p) => artistMatchKey(p.name)) }));
}
