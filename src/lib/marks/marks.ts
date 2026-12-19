// Reading and writing a user's marks (task 028). Plain functions that take a userId: the website's Server Actions
// call them now, the REST API of the mobile app and the MCP v2 tools will call the same functions later.
// They never check WHO is calling: the caller (Server Action, route) checks the session first.
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { userArtistReactions, userEventMarks } from "@/db/schema";
import { getYourArtists } from "@/lib/your-artists/your-artists";
import { artistKey } from "./artists";
import type { Reaction, UserMarks } from "./types";

/** Sets one column of the user's mark on an event, creating the row if needed (an "upsert"). */
async function setEventFlag(userId: string, eventId: string, column: "seen" | "interested", value: boolean) {
  await getDb()
    .insert(userEventMarks)
    .values({ userId, eventId, [column]: value })
    // the row already exists (primary key user_id + event_id): only change this column, keep the other one
    .onConflictDoUpdate({
      target: [userEventMarks.userId, userEventMarks.eventId],
      set: { [column]: value, updatedAt: new Date() },
    });
}

/** "seen" on / off. A row with seen and interested both false stays: harmless, and the next tap reuses it. */
export const setSeen = (userId: string, eventId: string, seen: boolean) => setEventFlag(userId, eventId, "seen", seen);

/** "interested" on / off, independent of "seen" (decision 4). */
export const setInterested = (userId: string, eventId: string, interested: boolean) =>
  setEventFlag(userId, eventId, "interested", interested);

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
 * user is interested in: they stay in the "new events" list.
 */
export async function markPageSeen(userId: string, eventIds: string[]) {
  const ids = [...new Set(eventIds)]; // the same id twice in one INSERT … ON CONFLICT would be an error
  if (ids.length === 0) return;
  await getDb()
    .insert(userEventMarks)
    .values(ids.map((eventId) => ({ userId, eventId, seen: true }))) // new rows: interested is false (default)
    .onConflictDoUpdate({
      target: [userEventMarks.userId, userEventMarks.eventId],
      set: { seen: true, updatedAt: new Date() },
      // existing rows: only those not marked "interested" (the WHERE of ON CONFLICT DO UPDATE)
      setWhere: eq(userEventMarks.interested, false),
    });
}

/**
 * "Mark all events as not seen" (decision 6): every event of the page back to not seen, interested ones included,
 * in one query. Events without a row are already "not seen": nothing to create.
 */
export async function markPageNotSeen(userId: string, eventIds: string[]) {
  if (eventIds.length === 0) return; // `IN ()` is not valid SQL
  await getDb()
    .update(userEventMarks)
    .set({ seen: false, updatedAt: new Date() })
    .where(and(eq(userEventMarks.userId, userId), inArray(userEventMarks.eventId, eventIds)));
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
