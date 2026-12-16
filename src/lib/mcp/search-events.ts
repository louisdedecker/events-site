// The `search_events` MCP tool's logic (task 025): a plain function, tested without HTTP. The route
// (src/app/api/mcp/route.ts) only registers it.
import { z } from "zod";
import { eventCategory } from "@/db/schema";
import { filterEvents } from "@/lib/events/filter-events";
import { getEvents } from "@/lib/events/get-events";
import { getVenues } from "@/lib/venues/get-venues";
import type { IsoDate } from "@/types/events-entities";
import { normalizeCity } from "./cities";
import { dayOf, languageInput, resolveVenue, ToolInputError, upcomingSessions } from "./common";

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
  language: languageInput,
  limit: z.number().int().min(1).max(50).default(10).describe("How many events to return, 1–50 (default 10)."),
});

/** The arguments after zod: `language` and `limit` are filled in with their defaults. */
export type SearchEventsArgs = z.output<typeof searchEventsInput>;

/** How many dates one result shows: enough for a list, get_event has all of them. */
const MAX_DATES = 3;

export async function searchEvents(args: SearchEventsArgs, today?: IsoDate) {
  const day = dayOf(today);
  const city = normalizeCity(args.city ?? ""); // "" = no city filter
  const venues = args.venue?.trim() || city ? await getVenues() : [];
  // the venue's code, from its name or code (task 030): getEvents() only knows codes
  const venue = args.venue?.trim() ? resolveVenue(args.venue, venues) : undefined;
  if (args.venue?.trim() && !venue) {
    throw new ToolInputError(`No venue '${args.venue}'. Venues: ${venues.map((v) => v.name).join(", ")}.`);
  }
  const all = await getEvents({ language: args.language, venue });
  // Two passes, like the website (task 022): first "from today on", THEN the model's filters. In one call `from` /
  // `to` would replace `upcoming` (filterEvents: from/to win), and from: "2026-01-01" would bring back the past.
  const upcoming = filterEvents(all, { upcoming: true, today: day });
  const inCity = city ? upcoming.filter((e) => normalizeCity(e.location.city) === city) : upcoming;
  const found = filterEvents(inCity, { category: args.category, q: args.q, from: args.from, to: args.to, today: day });
  // a city we don't cover: say so, the model would otherwise answer "nothing is on there"
  const unknownCity = found.length === 0 && city && !venues.some((v) => normalizeCity(v.city) === city);
  const cities = [...new Set(venues.map((v) => v.city))].join(", ");

  return {
    total: found.length, // all matches: the model knows when there are more than it got
    events: found.slice(0, args.limit).map((e) => {
      const sessions = upcomingSessions(e.sessions, day);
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
      };
    }),
    ...(unknownCity && { hint: `No venues in ${args.city?.trim()} yet. Cities: ${cities}.` }),
  };
}
