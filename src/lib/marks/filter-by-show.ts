// The "show" filter of the list (task 028, decision 5), applied in TypeScript after filterEvents(), like the others.
import type { Event } from "@/types/events-entities";
import { artistMatchKey } from "@/lib/your-artists/names";
import { eventArtists } from "./artists";
import type { Reaction, UserMarks } from "./types";

/** "all" is the default (the plain URL, no ?show=); "new" = not seen yet, `?show=new`; "your-artists" = "liked"
 *  (feature 004, leaves in its task 4). */
export const SHOW_OPTIONS = ["all", "new", "seen", "interested", "liked", "disliked", "your-artists"] as const;
export type Show = (typeof SHOW_OPTIONS)[number];
export const DEFAULT_SHOW: Show = "all";

/** True when any artist of the event (its participants, or a concert's title: eventArtists) has this reaction. */
function hasArtistWith(event: Event, marks: UserMarks, reaction: Reaction): boolean {
  return eventArtists(event).some((p) => marks.artists[artistMatchKey(p.name)] === reaction);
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
    case "your-artists": // until it leaves the filter (feature 004, task 4): the pasted artists are liked now
      return events.filter((e) => hasArtistWith(e, marks, "like"));
    case "disliked":
      return events.filter((e) => hasArtistWith(e, marks, "dislike"));
  }
}
