// Shared bits of the MCP tools (tasks 025–026): the `language` argument, the "never past events" rule, and the
// error a tool returns to the model.
import { z } from "zod";
import { todayInBelgium } from "@/lib/events/date-range";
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
export class ToolInputError extends Error {}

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
