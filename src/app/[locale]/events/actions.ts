"use server";
// Server Actions of the list and the detail overlay (task 028): the buttons call these functions as if they were
// local, Next.js turns each call into a POST request to the server. Anyone can send such a POST, so every action
// checks the session itself and validates its arguments: never trust what the browser sends.
// No revalidatePath: the page is not rendered again, a seen card stays on the page (grayed) until the next page
// load (decision 2); the buttons already show the new state.
import { z } from "zod";
import { getSession } from "@/lib/login/session";
import { markPageNotSeen, markPageSeen, setInterested, setSeen } from "@/lib/marks/marks";
import { setArtistReaction } from "@/lib/your-artists/artist-lists";

const eventId = z.string().min(1).max(200);
const artistName = z.string().trim().min(1).max(200);

/** The logged-in user's id, or an error (the buttons send logged-out visitors to the login page instead). */
async function userId(): Promise<string> {
  const session = await getSession();
  if (!session) throw new Error("not logged in");
  return session.user.id;
}

/** Seen on / off, for every date of the show. Answers the ids of the events changed: their cards change too. */
export async function setSeenAction(id: string, seen: boolean): Promise<string[]> {
  return setSeen(await userId(), eventId.parse(id), z.boolean().parse(seen));
}

export async function setInterestedAction(id: string, interested: boolean) {
  await setInterested(await userId(), eventId.parse(id), z.boolean().parse(interested));
}

/**
 * A thumb on the card of `tappedEvent`. Answers the ids of the events a dislike marked seen, or "tooMany" above the
 * limit of artists: an answer, not an error, because in production the browser doesn't get an error's message.
 */
export async function setArtistReactionAction(
  name: string,
  reaction: "like" | "dislike" | null,
  tappedEvent: string,
): Promise<string[] | "tooMany"> {
  return setArtistReaction(
    await userId(),
    artistName.parse(name),
    z.enum(["like", "dislike"]).nullable().parse(reaction),
    eventId.parse(tappedEvent),
  );
}

/** "Mark all events as seen" (seen = true) or "… as not seen" (false), for the events of one page and their other
 *  dates. Answers the ids of the events changed. */
export async function markPageSeenAction(ids: string[], seen: boolean): Promise<string[]> {
  const page = z.array(eventId).max(1000).parse(ids); // a page has at most 200 events, ~900 with "all"
  return z.boolean().parse(seen) ? markPageSeen(await userId(), page) : markPageNotSeen(await userId(), page);
}
