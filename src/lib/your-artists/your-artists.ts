// Reading and writing a user's "your artists" list (feature 004). Like lib/marks/marks.ts: plain functions that take a
// userId and never check WHO is calling, the caller (Server Action, page) checks the session first.
import { and, asc, count, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { artists, userArtists } from "@/db/schema";
import { cleanArtistName, YOUR_ARTISTS_LIMITS } from "./names";

/** The user's artists (stored names), A to Z. */
export async function getYourArtists(userId: string): Promise<string[]> {
  const rows = await getDb()
    .select({ name: artists.name })
    .from(userArtists)
    .innerJoin(artists, eq(artists.id, userArtists.artistId))
    .where(eq(userArtists.userId, userId))
    .orderBy(asc(artists.name));
  return rows.map((r) => r.name);
}

/** Adds names (from parseArtistNames) to the user's list. Returns how many are new, or "tooMany" (nothing is added). */
export async function addYourArtists(userId: string, names: string[]): Promise<number | "tooMany"> {
  if (names.length === 0) return 0;
  if (names.length > YOUR_ARTISTS_LIMITS.artists) return "tooMany";
  return getDb().transaction(async (tx) => {
    // a name another user listed already: its row is reused
    await tx.insert(artists).values(names.map((name) => ({ name }))).onConflictDoNothing();
    const added = await tx
      .insert(userArtists)
      .select(
        tx
          .select({ userId: sql<string>`${userId}`.as("user_id"), artistId: artists.id, createdAt: sql<Date>`now()`.as("created_at") })
          .from(artists)
          .where(inArray(artists.name, names)),
      )
      .onConflictDoNothing()
      .returning({ artistId: userArtists.artistId });
    const [{ total }] = await tx.select({ total: count() }).from(userArtists).where(eq(userArtists.userId, userId));
    if (total > YOUR_ARTISTS_LIMITS.artists) throw new TooMany(); // a throw undoes both inserts
    return added.length;
  }).catch((err) => {
    if (err instanceof TooMany) return "tooMany" as const;
    throw err;
  });
}

class TooMany extends Error {}

/** Takes one artist off the user's list. The `artists` row stays: other users may have it. */
export async function removeYourArtist(userId: string, name: string) {
  const artist = getDb().select({ id: artists.id }).from(artists).where(eq(artists.name, cleanArtistName(name)));
  await getDb().delete(userArtists).where(and(eq(userArtists.userId, userId), inArray(userArtists.artistId, artist)));
}
