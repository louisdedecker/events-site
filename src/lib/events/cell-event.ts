// What the event cell shows of an event (feature 005): the site makes it from the full event, the MCP can send the same
// small object to the chat's page, so the rules (price, sold out, main artist) run in one place. Pure functions.
import { cardArtist } from "@/lib/marks/artists";
import type { Event } from "@/types/events-entities";
import { ticketPrice } from "./ticket-price";

export interface CellEvent {
  id: string;
  title: string;
  subtitle?: string;
  category: Event["category"];
  /** the event's page on the organiser's site */
  url: string;
  image?: string;
  venue: string;
  city: string;
  /** the first date, "YYYY-MM-DD", and its time, "HH:MM", when known */
  date: string;
  time?: string;
  /** how many dates come after the first */
  moreDates: number;
  /** every date is sold out */
  soldOut: boolean;
  /** the normal ticket in euros (ticket-price.ts), not the student / VIP prices; none when sold out */
  price?: number;
  /** the venue's tags, all of them */
  tags: string[];
  /** the artist the thumbs are about: the headliner, or the first participant; none for a show without artists */
  artist?: string;
}

export function toCellEvent(event: Event): CellEvent {
  const [first, ...others] = event.sessions;
  const soldOut = event.sessions.every((s) => s.status === "sold_out");
  return {
    id: event.id,
    title: event.title,
    subtitle: event.subtitle,
    category: event.category,
    url: event.url,
    image: event.thumbnail ?? event.image,
    venue: event.location.venue,
    city: event.location.city,
    date: first.date,
    time: first.time,
    moreDates: others.length,
    soldOut,
    price: soldOut ? undefined : ticketPrice(event),
    tags: event.tags ?? [],
    artist: cardArtist(event)?.name,
  };
}

/** Whose songs the preview plays: the event's artist, else its title (task 035, decision 3). */
export function previewArtist(event: Pick<CellEvent, "artist" | "title">): string {
  return event.artist ?? event.title;
}
