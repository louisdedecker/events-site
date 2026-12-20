// The user's marks next to an event in a tool's answer (feature 005, M10): the same things as on the site's card.
import { cardArtist } from "@/lib/marks/artists";
import { NO_MARK, type Reaction, type UserMarks } from "@/lib/marks/types";
import { artistMatchKey } from "@/lib/your-artists/names";
import type { Event } from "@/types/events-entities";

export interface EventMarks {
  interested: boolean;
  seen: boolean;
  /** The main artist, the one the thumbs on the site's card are for. Left out when the event has no artist. */
  artist?: { name: string; reaction: Reaction | null };
}

export function marksOf(event: Event, marks: UserMarks): EventMarks {
  const { interested, seen } = marks.events[event.id] ?? NO_MARK;
  const name = cardArtist(event)?.name;
  return {
    interested,
    seen,
    ...(name && { artist: { name, reaction: marks.artists[artistMatchKey(name)] ?? null } }),
  };
}
