// Artists = the `participants` of an event's sessions (task 028, decision 3). Pure functions, no database.
import { artistMatchKey } from "@/lib/your-artists/names";
import type { Event, Participant } from "@/types/events-entities";

/** The part of an event its artists are read from. */
type ArtistSource = Pick<Event, "category" | "title"> & { sessions: Pick<Event["sessions"][number], "participants">[] };

/**
 * Every participant of the event, once per artist (an artist playing 3 nights is in 3 sessions).
 * A concert whose venue lists no participants (AFAS Dome, Forest National, Lotto Arena almost never do) has the
 * event title as its artist: their concert titles are the artist's name ("Nothing But Thieves"), so it gets thumbs
 * and counts for "liked / disliked artists" (phone feedback, 2026-12-16). Not for other categories: a show's title
 * ("Swan Lake") is not an artist.
 */
export function eventArtists(event: ArtistSource): Participant[] {
  const byKey = new Map<string, Participant>();
  for (const s of event.sessions) {
    for (const p of s.participants ?? []) {
      const key = artistMatchKey(p.name);
      if (key && !byKey.has(key)) byKey.set(key, p);
    }
  }
  if (byKey.size === 0 && event.category === "concert" && artistMatchKey(event.title ?? "")) {
    return [{ name: event.title.trim() }];
  }
  return [...byKey.values()];
}

/**
 * The one artist the event card shows thumbs for: the headliner when there is one, otherwise the first name in the
 * list (decision 3). undefined when the event has no artist (not a concert and no participants: no thumbs on the card).
 */
export function cardArtist(event: ArtistSource): Participant | undefined {
  const all = eventArtists(event);
  return all.find((p) => p.role === "headliner") ?? all[0];
}
