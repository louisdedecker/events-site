"use server";
// Server Actions of the profile: "Your artists" (feature 004), the liked and the disliked list, and "Connected AI apps"
// (feature 005). Anyone can send such a POST: every action checks the session itself and validates its arguments.
// refresh() (next/cache) renders the profile again in the same answer, so the lists and their counts come from the
// database; it also empties the browser's cache of visited pages, so the events list follows.
import { refresh } from "next/cache";
import { z } from "zod";
import { disconnectApp } from "@/lib/login/connected-apps";
import { getSession } from "@/lib/login/session";
import type { Reaction } from "@/lib/marks/types";
import { parseArtistNames, YOUR_ARTISTS_LIMITS } from "@/lib/your-artists/names";
import { addToArtistList, clearArtistList, removeFromArtistList, type MoveAnswer } from "@/lib/your-artists/artist-lists";

export type AddArtistsResult =
  | { status: "ok"; added: number }
  | { status: "tooMany" | "empty" }
  | { status: "inOtherList"; names: string[] }; // nothing is written: ask, then send the same text with the answer

const reaction = z.enum(["like", "dislike"]);
const moveAnswer = z.enum(["yes", "no"]).optional();

async function userId(): Promise<string> {
  const session = await getSession();
  if (!session) throw new Error("not logged in");
  return session.user.id;
}

/**
 * The text as pasted: the names are taken out of it here, never trusted from the browser. `move`: the answer about the
 * artists that are in the other list, none the first time.
 */
export async function addArtistsAction(list: Reaction, text: string, move?: MoveAnswer): Promise<AddArtistsResult> {
  const user = await userId();
  const pasted = z.string().parse(text);
  if (pasted.length > YOUR_ARTISTS_LIMITS.text) return { status: "tooMany" };
  const names = parseArtistNames(pasted);
  if (names.length === 0) return { status: "empty" };
  const added = await addToArtistList(user, reaction.parse(list), names, moveAnswer.parse(move));
  if (added === "tooMany") return { status: "tooMany" };
  if (typeof added === "object") return { status: "inOtherList", names: added.inOtherList };
  refresh(); // also when nothing is new: a name can have another spelling
  return { status: "ok", added };
}

export async function removeArtistAction(list: Reaction, name: string) {
  const user = await userId();
  await removeFromArtistList(user, reaction.parse(list), z.string().min(1).max(YOUR_ARTISTS_LIMITS.name).parse(name));
  refresh();
}

export async function clearArtistsAction(list: Reaction) {
  await clearArtistList(await userId(), reaction.parse(list));
  refresh();
}

/** Only an app of the logged-in user: the user id comes from the session, never from the browser. */
export async function disconnectAppAction(appId: string) {
  await disconnectApp(await userId(), z.string().min(1).max(2000).parse(appId));
  refresh();
}
