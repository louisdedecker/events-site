// Pure functions: database rows → the `Event` JSON of the scrapers / n8n endpoint. Unit tested, no database needed.
import type { events, sessions } from "@/db/schema";
import type { Event, Session } from "@/types/events-entities";

export type EventRow = typeof events.$inferSelect; // the TypeScript type of one row, generated from the schema
export type SessionRow = typeof sessions.$inferSelect;
export interface TextRow {
  title: string;
  subtitle: string | null;
  description: string | null;
  url: string;
  tags: string[] | null;
}

/** Removes keys whose value is null or undefined: "unknown" = key left out, the scrapers' rule. */
function compact<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined)) as T;
}

/** PostgreSQL `time` comes back as "20:00:00"; the API uses "20:00". */
const hhmm = (t: string | null) => (t ? t.slice(0, 5) : null);

export function toApiSession(s: SessionRow): Session {
  return compact({
    start: s.startRaw, // the original string, offset included ("2027-03-10T20:00:00+01:00"), not the UTC instant
    end: s.endRaw,
    date: s.date,
    time: hhmm(s.time),
    doors: hhmm(s.doors),
    room: s.room,
    status: s.status,
    ticketUrl: s.ticketUrl,
    prices: s.prices,
    attributes: s.attributes,
    participants: s.participants,
  }) as Session;
}

export function toApiEvent(e: EventRow, text: TextRow, sessionRows: SessionRow[]): Event {
  return compact({
    id: e.id,
    category: e.category,
    title: text.title,
    subtitle: text.subtitle,
    url: text.url,
    thumbnail: e.thumbnail,
    image: e.image,
    description: text.description,
    tags: text.tags,
    language: e.performanceLanguage,
    location: compact({
      venue: e.locationVenue,
      city: e.city,
      address: e.address,
      geo: e.lat !== null && e.lng !== null ? { lat: e.lat, lng: e.lng } : null,
    }),
    sessions: sessionRows.map(toApiSession),
    details: e.details,
  }) as Event;
}
