// The `get_event` MCP tool's logic (task 026): all the details of ONE event, for the event the user picked.
import { z } from "zod";
import { filterEvents } from "@/lib/events/filter-events";
import { getEvent } from "@/lib/events/get-events";
import { getMarks } from "@/lib/marks/marks";
import type { Event, IsoDate } from "@/types/events-entities";
import { eventCardData } from "./card-data";
import { dayOf, languageInput, ToolInputError, upcomingSessions } from "./common";
import { marksOf } from "./event-marks";

export const getEventInput = z.object({
  id: z.string().max(200).describe("Event id from search_events, e.g. 'ab:12345'."),
  language: languageInput,
});

export type GetEventArgs = z.output<typeof getEventInput>;

/** The scraper docs: descriptions are cut to ~500 characters for the MCP (short context, less prompt injection). */
export const MAX_DESCRIPTION = 500;

/** "A long text…" cut at `max` characters, on a word boundary when there is one. */
export function shorten(text: string, max = MAX_DESCRIPTION): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max / 2 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

/** The event a tool is asked about. Never past events (task 024): one that is over is "not found", like an unknown id. */
export async function findUpcomingEvent(id: string, language: string, today?: IsoDate): Promise<Event> {
  const e = await getEvent(id, language);
  if (!e || filterEvents([e], { upcoming: true, today: dayOf(today) }).length === 0) {
    throw new ToolInputError(`No upcoming event with the id '${id}'. Use search_events to find events and their ids.`);
  }
  return e;
}

/** `userId`: the user's marks come along (feature 005). Reading an event never marks it as seen. `cards`: as in searchEvents. */
export async function getEventDetails(
  { id, language }: GetEventArgs,
  { userId, today }: { userId?: string; today?: IsoDate } = {},
) {
  const day = dayOf(today);
  const [e, marks] = await Promise.all([findUpcomingEvent(id, language, day), userId ? getMarks(userId) : undefined]);
  const sessions = upcomingSessions(e.sessions, day);
  return {
    id: e.id,
    title: e.title,
    ...(e.subtitle && { subtitle: e.subtitle }),
    category: e.category,
    ...(e.description && { description: shorten(e.description) }),
    ...(e.tags && { tags: e.tags }),
    ...(e.language && { language: e.language }), // language of the performance / film itself
    venue: e.location.venue,
    ...(e.location.address && { address: e.location.address }),
    city: e.location.city,
    // all the sessions not over yet, with status, prices, ticket link, performers… (the scraper's JSON as is)
    sessions,
    ...(e.details && { details: e.details }),
    // the big card's image (task 031): the full size, else the small one
    ...((e.image ?? e.thumbnail) && { image: e.image ?? e.thumbnail }),
    url: e.url,
    ...(marks && { marks: marksOf(e, marks) }),
    cards: [eventCardData(e, sessions)],
  };
}
