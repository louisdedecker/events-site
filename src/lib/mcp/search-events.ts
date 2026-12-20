// The `search_events` MCP tool's logic (task 025): a plain function, tested without HTTP. The route
// (src/app/api/mcp/route.ts) only registers it.
import { z } from "zod";
import { eventCategory } from "@/db/schema";
import { filterEvents } from "@/lib/events/filter-events";
import { getEvents } from "@/lib/events/get-events";
import { filterByShow, SHOW_OPTIONS } from "@/lib/marks/filter-by-show";
import { getMarks } from "@/lib/marks/marks";
import { SORT_OPTIONS, sortEvents } from "@/lib/marks/sort-events";
import { NO_MARKS } from "@/lib/marks/types";
import { getVenues } from "@/lib/venues/get-venues";
import type { IsoDate } from "@/types/events-entities";
import { eventCardData } from "./card-data";
import { normalizeCity } from "./cities";
import { dayOf, languageInput, resolveVenue, ToolInputError, upcomingSessions } from "./common";
import { marksOf } from "./event-marks";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use the format YYYY-MM-DD, e.g. 2026-12-05");

export const searchEventsInput = z.object({
  q: z
    .string()
    .max(200)
    .optional()
    .describe(
      "Free-text words, ALL must appear in the title, subtitle, description, artists, venue, city or tags (any order, case and accents " +
        "ignored), e.g. 'jazz' or 'stand-up'. Write them in the `language` you chose. Leave empty to list everything.",
    ),
  category: z.enum(eventCategory.enumValues).optional().describe("Only events of this category."),
  venue: z
    .string()
    .max(50)
    .optional()
    .describe("Venue name or code, e.g. 'Ancienne Belgique' or 'ab' (any case, accents ignored)."),
  city: z
    .string()
    .max(50)
    .optional()
    .describe(
      "Only events in this city, e.g. 'Antwerp'; its French, Dutch or German name works too ('Anvers', 'Antwerpen'). " +
        "Put a city here, not in `q`.",
    ),
  from: isoDate
    .optional()
    .describe("First day, YYYY-MM-DD, included. Days before today are ignored (only upcoming events)."),
  to: isoDate.optional().describe("Last day, YYYY-MM-DD, included. For one day, give the same date in from and to."),
  show: z
    .enum(SHOW_OPTIONS)
    .exclude(["all"]) // leaving the argument out = all
    .optional()
    .describe(
      "Only the user's own events; needs their bel-events account. 'interested': marked interested; 'new': not seen yet; " +
        "'seen': already looked at on bel-events; 'liked' / 'disliked': with an artist they like / dislike. Leave empty for all events.",
    ),
  sort: z
    .enum(SORT_OPTIONS)
    .optional()
    .describe(
      "'for-you': events with artists the user likes or marked interested first, disliked artists last, by date inside " +
        "each group; needs their account. 'date': by date, for questions like 'what is the next concert?'. Leave empty " +
        "for the default: 'for-you' with an account, 'date' without.",
    ),
  language: languageInput,
  limit: z.number().int().min(1).max(50).default(10).describe("How many events to return, 1–50 (default 10)."),
  offset: z
    .number()
    .int()
    .min(0)
    .default(0)
    .describe("How many events to skip, for the next ones: 10 after a first call with limit 10. Keep the other arguments the same."),
});

/** The arguments after zod: `language`, `limit` and `offset` are filled in with their defaults. */
export type SearchEventsArgs = z.output<typeof searchEventsInput>;

/** How many dates one result shows: enough for a list, get_event has all of them. */
const MAX_DATES = 3;

/** Does this search need to know who asks (M6)? `args`: straight from the message, not checked by zod yet. */
export function isPersonalSearch(args: unknown): boolean {
  const { show, sort } = (args ?? {}) as { show?: unknown; sort?: unknown };
  return searchEventsInput.shape.show.unwrap().safeParse(show).success || sort === "for-you";
}

/**
 * `userId`: the search is for this user, with their marks and order (feature 005).
 * `cards` is only for the event cards in the chat: the route keeps it out of the text for the model.
 */
export async function searchEvents(
  args: SearchEventsArgs,
  { userId, today }: { userId?: string; today?: IsoDate } = {},
) {
  // the route asks to log in before it comes to this
  if (!userId && isPersonalSearch(args)) throw new Error("personal search without a user");
  const day = dayOf(today);
  const city = normalizeCity(args.city ?? ""); // "" = no city filter
  const venues = args.venue?.trim() || city ? await getVenues() : [];
  // the venue's code, from its name or code (task 030): getEvents() only knows codes
  const venue = args.venue?.trim() ? resolveVenue(args.venue, venues) : undefined;
  if (args.venue?.trim() && !venue) {
    throw new ToolInputError(`No venue '${args.venue}'. Venues: ${venues.map((v) => v.name).join(", ")}.`);
  }
  const [all, marks] = await Promise.all([
    getEvents({ language: args.language, venue }),
    userId ? getMarks(userId) : undefined,
  ]);
  // Two passes, like the website (task 022): first "from today on", THEN the model's filters. In one call `from` /
  // `to` would replace `upcoming` (filterEvents: from/to win), and from: "2026-01-01" would bring back the past.
  const upcoming = filterEvents(all, { upcoming: true, today: day });
  const inCity = city ? upcoming.filter((e) => normalizeCity(e.location.city) === city) : upcoming;
  const matching = filterEvents(inCity, { category: args.category, q: args.q, from: args.from, to: args.to, today: day });
  // then like the website: "show", and the order before the cut
  const shown = filterByShow(matching, args.show ?? "all", marks ?? NO_MARKS);
  const found = sortEvents(shown, args.sort ?? (marks ? "for-you" : "date"), marks ?? NO_MARKS);
  // a city we don't cover: say so, the model would otherwise answer "nothing is on there"
  const unknownCity = found.length === 0 && city && !venues.some((v) => normalizeCity(v.city) === city);
  const cities = [...new Set(venues.map((v) => v.city))].join(", ");

  const page = found
    .slice(args.offset, args.offset + args.limit)
    .map((event) => ({ event, sessions: upcomingSessions(event.sessions, day) }));

  return {
    total: found.length, // all matches: the model knows when there are more than it got
    events: page.map(({ event: e, sessions }) => {
      return {
        id: e.id,
        title: e.title,
        ...(e.subtitle && { subtitle: e.subtitle }),
        category: e.category,
        venue: e.location.venue,
        city: e.location.city,
        // the scraper's `start`: "2027-03-10T20:00:00+01:00", or just "2027-03-10" when the time is unknown
        dates: sessions.slice(0, MAX_DATES).map((s) => (s.end ? `${s.start} → ${s.end}` : s.start)),
        ...(sessions.length > MAX_DATES && { moreDates: sessions.length - MAX_DATES }),
        // the card's image (task 031): the small version, else the big one
        ...((e.thumbnail ?? e.image) && { thumbnail: e.thumbnail ?? e.image }),
        url: e.url,
        ...(marks && { marks: marksOf(e, marks) }),
      };
    }),
    cards: page.map(({ event, sessions }) => eventCardData(event, sessions)),
    ...(unknownCity && { hint: `No venues in ${args.city?.trim()} yet. Cities: ${cities}.` }),
  };
}
