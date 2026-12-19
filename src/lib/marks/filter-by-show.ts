// The "show" filter of the list (task 028, decision 5), applied in TypeScript after filterEvents(), like the others.
import type { Event } from "@/types/events-entities";
import { artistMatchKey } from "@/lib/your-artists/names";
import { artistKey, eventArtists } from "./artists";
import type { Reaction, UserMarks } from "./types";

/** "all" is the default (the plain URL, no ?show=); "new" = not seen yet, `?show=new`; "your-artists" = an artist of
 *  the list in the profile (feature 004). */
export const SHOW_OPTIONS = ["all", "new", "seen", "interested", "liked", "disliked", "your-artists"] as const;
export type Show = (typeof SHOW_OPTIONS)[number];
export const DEFAULT_SHOW: Show = "all";

/** True when any artist of the event (its participants, or a concert's title: eventArtists) has this reaction. */
function hasArtistWith(event: Event, marks: UserMarks, reaction: Reaction): boolean {
  return eventArtists(event).some((p) => marks.artists[artistKey(p.name)] === reaction);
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
    case "your-artists": {
      const yours = new Set(marks.yourArtists.map(artistMatchKey));
      return events.filter((e) => eventArtists(e).some((p) => yours.has(artistMatchKey(p.name))));
    }
  }
}
