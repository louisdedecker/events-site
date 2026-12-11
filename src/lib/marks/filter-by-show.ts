// The "show" filter of the list (task 028, decision 5), applied in TypeScript after filterEvents(), like the others.
import type { Event } from "@/types/events-entities";
import { artistKey } from "./artists";
import type { Reaction, UserMarks } from "./types";

/** "all" is the default (the plain URL, no ?show=); "new" = not seen yet, `?show=new`. */
export const SHOW_OPTIONS = ["all", "new", "seen", "interested", "liked", "disliked"] as const;
export type Show = (typeof SHOW_OPTIONS)[number];
export const DEFAULT_SHOW: Show = "all";

/** True when any participant of the event is an artist the user gave this reaction. */
function hasArtistWith(event: Event, marks: UserMarks, reaction: Reaction): boolean {
  return event.sessions.some((s) => s.participants?.some((p) => marks.artists[artistKey(p.name)] === reaction));
}

export function filterByShow(events: Event[], show: Show, marks: UserMarks): Event[] {
  const mark = (e: Event) => marks.events[e.id];
  switch (show) {
    case "all":
      return events;
    case "new":
      return events.filter((e) => !mark(e)?.seen);
    case "seen":
      return events.filter((e) => mark(e)?.seen);
    case "interested":
      return events.filter((e) => mark(e)?.interested);
    case "liked":
      return events.filter((e) => hasArtistWith(e, marks, "like"));
    case "disliked":
      return events.filter((e) => hasArtistWith(e, marks, "dislike"));
  }
}
