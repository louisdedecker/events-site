// Reading and writing a user's marks (task 028). Plain functions that take a userId: the website's Server Actions
// call them now, the REST API of the mobile app and the MCP v2 tools will call the same functions later.
// They never check WHO is calling: the caller (Server Action, route) checks the session first.
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { userArtistReactions, userEventMarks } from "@/db/schema";
import { getYourArtists } from "@/lib/your-artists/your-artists";
import { artistKey } from "./artists";
import { withOtherDates } from "./same-show";
import type { Reaction, UserMarks } from "./types";

/**
 * "seen" on / off, for every date of the show (same-show.ts). Returns the ids of the events changed, so the browser
 * can update their cards too. A row with seen and interested both false stays: harmless, the next tap reuses it.
 */
export async function setSeen(userId: string, eventId: string, seen: boolean): Promise<string[]> {
  const ids = await withOtherDates(getDb(), [eventId]);
  await getDb()
    .insert(userEventMarks)
    .values(ids.map((id) => ({ userId, eventId: id, seen })))
    .onConflictDoUpdate({
      target: [userEventMarks.userId, userEventMarks.eventId],
      set: { seen, updatedAt: new Date() },
    });
  return ids;
}

/** "interested" on / off, independent of "seen" (decision 4), for this date only. */
export async function setInterested(userId: string, eventId: string, interested: boolean) {
  await getDb()
    .insert(userEventMarks)
    .values({ userId, eventId, interested })
    // an "upsert": the row already exists (primary key user_id + event_id) → only change this column, keep the other
    .onConflictDoUpdate({
      target: [userEventMarks.userId, userEventMarks.eventId],
      set: { interested, updatedAt: new Date() },
    });
}

/** Like / dislike an artist by name; null clears the reaction (deletes the row). */
export async function setArtistReaction(userId: string, name: string, reaction: Reaction | null) {
  const key = artistKey(name);
  if (!key) throw new Error("empty artist name");
  if (reaction === null) {
    await getDb()
      .delete(userArtistReactions)
      .where(and(eq(userArtistReactions.userId, userId), eq(userArtistReactions.artistKey, key)));
    return;
  }
  await getDb()
    .insert(userArtistReactions)
    .values({ userId, artistKey: key, artistName: name.trim(), reaction })
    .onConflictDoUpdate({
      target: [userArtistReactions.userId, userArtistReactions.artistKey],
      set: { reaction, artistName: name.trim(), updatedAt: new Date() },
    });
}

/**
 * "Mark all events as seen" (decision 6): every event of the page marked seen, in ONE query, except the events the
 * user is interested in: they stay in the "new events" list. The other dates of the page's shows too, on whatever page
 * they are. Returns the ids of the events marked.
 */
export async function markPageSeen(userId: string, eventIds: string[]): Promise<string[]> {
  // each id once: the same id twice in one INSERT … ON CONFLICT would be an error
  const ids = await withOtherDates(getDb(), eventIds);
  if (ids.length === 0) return [];
  const marked = await getDb()
    .insert(userEventMarks)
    .values(ids.map((eventId) => ({ userId, eventId, seen: true }))) // new rows: interested is false (default)
    .onConflictDoUpdate({
      target: [userEventMarks.userId, userEventMarks.eventId],
      set: { seen: true, updatedAt: new Date() },
      // existing rows: only those not marked "interested" (the WHERE of ON CONFLICT DO UPDATE)
      setWhere: eq(userEventMarks.interested, false),
    })
    .returning({ id: userEventMarks.eventId }); // the rows skipped by setWhere are not in it
  return marked.map((m) => m.id);
}

/**
 * "Mark all events as not seen" (decision 6): every event of the page back to not seen, interested ones included,
 * and the other dates of their shows. Events without a row are already "not seen": nothing to create. Returns the ids.
 */
export async function markPageNotSeen(userId: string, eventIds: string[]): Promise<string[]> {
  const ids = await withOtherDates(getDb(), eventIds);
  if (ids.length === 0) return []; // `IN ()` is not valid SQL
  await getDb()
    .update(userEventMarks)
    .set({ seen: false, updatedAt: new Date() })
    .where(and(eq(userEventMarks.userId, userId), inArray(userEventMarks.eventId, ids)));
  return ids;
}

/**
 * Every mark of the user, for the list and the detail overlay. Three small queries (a user marks tens or hundreds of
 * events, not millions); the list then filters in TypeScript, like the other filters (filter-events.ts).
 */
export async function getMarks(userId: string): Promise<UserMarks> {
  const [eventRows, artistRows, yourArtists] = await Promise.all([
    getDb()
      .select({ eventId: userEventMarks.eventId, seen: userEventMarks.seen, interested: userEventMarks.interested })
      .from(userEventMarks)
      .where(eq(userEventMarks.userId, userId)),
    getDb()
      .select({ artistKey: userArtistReactions.artistKey, reaction: userArtistReactions.reaction })
      .from(userArtistReactions)
      .where(eq(userArtistReactions.userId, userId)),
    getYourArtists(userId),
  ]);
  return {
    events: Object.fromEntries(eventRows.map((r) => [r.eventId, { seen: r.seen, interested: r.interested }])),
    artists: Object.fromEntries(artistRows.map((r) => [r.artistKey, r.reaction])),
    yourArtists,
  };
}
