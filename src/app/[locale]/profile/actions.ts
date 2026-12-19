"use server";
// Server Actions of the profile's "Your artists" (feature 004). Anyone can send such a POST: every action checks the
// session itself and validates its arguments. Both return the user's list as it is now.
import { z } from "zod";
import { getSession } from "@/lib/login/session";
import { parseArtistNames, YOUR_ARTISTS_LIMITS } from "@/lib/your-artists/names";
import { addYourArtists, getYourArtists, removeYourArtist } from "@/lib/your-artists/your-artists";

export type AddArtistsResult = { status: "ok"; added: number; artists: string[] } | { status: "tooMany" | "empty" };

async function userId(): Promise<string> {
  const session = await getSession();
  if (!session) throw new Error("not logged in");
  return session.user.id;
}

/** The text as pasted: the names are taken out of it here, never trusted from the browser. */
export async function addArtistsAction(text: string): Promise<AddArtistsResult> {
  const user = await userId();
  const pasted = z.string().parse(text);
  if (pasted.length > YOUR_ARTISTS_LIMITS.text) return { status: "tooMany" };
  const names = parseArtistNames(pasted);
  if (names.length === 0) return { status: "empty" };
  const added = await addYourArtists(user, names);
  if (added === "tooMany") return { status: "tooMany" };
  return { status: "ok", added, artists: await getYourArtists(user) };
}

export async function removeArtistAction(name: string): Promise<string[]> {
  const user = await userId();
  await removeYourArtist(user, z.string().min(1).max(YOUR_ARTISTS_LIMITS.name).parse(name));
  return getYourArtists(user);
}
