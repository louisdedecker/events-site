// Shared bits of the MCP tools (tasks 025–026): the `language` argument, the "never past events" rule, the venue by
// name or code (task 030), and the error a tool returns to the model.
import { DrizzleQueryError } from "drizzle-orm";
import { z } from "zod";
import { todayInBelgium } from "@/lib/events/date-range";
import { fold } from "@/lib/events/filter-events";
import type { IsoDate, Session } from "@/types/events-entities";

/** `language` argument of every tool (task 024): the user's language, filled in by the model. */
export const languageInput = z
  .enum(["en", "fr", "nl"])
  .default("en")
  .describe(
    "Language of the returned texts: use the user's language (en, fr or nl; for any other language use en and " +
      "translate in your answer). An event without this translation comes back in another one.",
  );

/**
 * A problem the MODEL can fix (unknown venue, unknown id…). The route turns it into a tool result with
 * `isError: true` and this message, so the model reads it and retries, instead of a protocol error.
 */
export class ToolInputError extends Error {
  /** `reason`: for the event cards page, which shows its own message in the user's language. */
  constructor(
    message: string,
    readonly reason?: "tooManyArtists",
  ) {
    super(message);
  }
}

/**
 * An error as the log may hold it. Drizzle puts the values of a failed query in its message (a user's id, the name of an
 * artist they like): then only the query and PostgreSQL's own message are kept.
 */
export function errorForLog(err: unknown): unknown {
  if (!(err instanceof DrizzleQueryError)) return err;
  const cause = err.cause as (Error & { code?: string }) | undefined;
  return `${cause?.code ?? ""} ${cause?.message ?? "query failed"} (${err.query})`.trim();
}

/** The day the tools count from: today in Belgium, or the day a test passes in. */
export function dayOf(today?: IsoDate): IsoDate {
  return today ?? todayInBelgium();
}

/**
 * The sessions not over yet (task 024: never past events). Same rule as isInRange(): a session runs from `date`
 * to the day of `end`, so a running exhibition stays.
 */
export function upcomingSessions(sessions: Session[], today: IsoDate): Session[] {
  return sessions.filter((s) => (s.end ? s.end.slice(0, 10) : s.date) >= today);
}

/** "OM Liège" → ["om", "liege"], "ancienne-belgique" → ["ancienne", "belgique"]. */
const wordsOf = (text: string) => fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/**
 * "AB", "Ancienne Belgique", "the AB" → "ab". First the exact code or name; else by whole words: all the words of
 * the venue (name or code) are in the input, or the other way round ("Lotto"). Not by substring: "De Roma" contains
 * "om". Nothing, or several venues → undefined.
 */
export function resolveVenue(input: string, venues: { code: string; name: string }[]): string | undefined {
  const words = wordsOf(input);
  if (words.length === 0) return undefined;
  const same = (text: string) => wordsOf(text).join(" ") === words.join(" ");
  const exact = venues.find((v) => same(v.code) || same(v.name));
  if (exact) return exact.code;

  const allIn = (a: string[], b: string[]) => a.every((w) => b.includes(w));
  const matches = venues.filter((v) => {
    const name = wordsOf(v.name);
    return allIn(name, words) || allIn(wordsOf(v.code), words) || allIn(words, name);
  });
  return matches.length === 1 ? matches[0].code : undefined;
}
