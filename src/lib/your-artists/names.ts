// "Your artists" (feature 004): the names a user pastes → the names we store and compare. Pure functions, no database
// (the profile's form uses the limits in the browser too).
import { norm } from "@/lib/previews/artist-audio";

export const YOUR_ARTISTS_LIMITS = { text: 100_000, name: 200, artists: 2000 };

/** The form a name is stored in: lower case, no accents, single spaces. "  Angèle\u00a0 " → "angele". */
export function cleanArtistName(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD") // "è" → "e" + accent
    .replace(/[\u0300-\u036f]/g, "") // the accents
    .normalize("NFC") // letters NFD split without an accent (Korean) whole again
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * What two names are compared on, more tolerant than the stored form: "The Black Keys" = "black keys", "AC/DC" =
 * "acdc", "KoЯn" = "korn" (norm, also used to find the artist on Deezer). A name norm leaves (almost) nothing of, like
 * "!!!" or one in another alphabet, is compared as stored.
 */
export function artistMatchKey(name: string): string {
  const key = norm(name);
  return key.length > 1 ? key : cleanArtistName(name);
}

/** A line of a pasted list without what is not the name: "1. Korn", "• Korn", "Korn," or a table row "1⇥Korn⇥12 plays". */
function nameInLine(line: string): string {
  const cells = line.split("\t").map((c) => c.trim()).filter(Boolean);
  const cell = cells.find((c) => !/^\d+$/.test(c)) ?? cells[0] ?? ""; // a lone "311" is a band, not a row number
  return cleanArtistName(cell.replace(/^([-–—•*·]|\d+[.)])\s+/, "").replace(/[,;]+$/, ""));
}

/**
 * A pasted list → the names to store, each once. One name per line; a text of one line is split on commas and
 * semicolons. With several lines a comma belongs to the name: "Tyler, The Creator", "Earth, Wind & Fire".
 */
export function parseArtistNames(text: string): string[] {
  const lines = text.split(/[\r\n]+/).filter((l) => l.trim());
  const parts = lines.length === 1 ? lines[0].split(/[,;]/) : lines;
  const names = parts.map(nameInLine).filter((n) => n && n.length <= YOUR_ARTISTS_LIMITS.name);
  return [...new Set(names)];
}
