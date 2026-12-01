// Artists = the `participants` of an event's sessions (task 028, decision 3). Pure functions, no database.
import type { Event, Participant } from "@/types/events-entities";

/** The key an artist is stored under: venues write "Pierre de Maere" or "Pierre De Maere", both → "pierre de maere". */
export const artistKey = (name: string) => name.trim().toLowerCase();

/** Every participant of the event, once per artist (an artist playing 3 nights is in 3 sessions). */
export function eventArtists(event: Event): Participant[] {
  const byKey = new Map<string, Participant>();
  for (const s of event.sessions) {
    for (const p of s.participants ?? []) {
      const key = artistKey(p.name);
      if (key && !byKey.has(key)) byKey.set(key, p);
    }
  }
  return [...byKey.values()];
}

/**
 * The one artist the event card shows thumbs for: the headliner when there is one, otherwise the first name in the
 * list (decision 3). undefined when the event has no participants (no thumbs on the card).
 */
export function cardArtist(event: Event): Participant | undefined {
  const all = eventArtists(event);
  return all.find((p) => p.role === "headliner") ?? all[0];
}
