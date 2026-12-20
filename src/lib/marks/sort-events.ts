// The order of the list for a logged-in user (feature 004, M18–M20), applied after the filters and before the pages
// are cut. Pure function: the events come in by date (getEvents) and stay by date inside each group.
import type { Event } from "@/types/events-entities";
import { hasArtistWith } from "./filter-by-show";
import type { UserMarks } from "./types";

/** "for-you" is the default (the plain URL, no ?sort=). */
export const SORT_OPTIONS = ["for-you", "date"] as const;
export type Sort = (typeof SORT_OPTIONS)[number];
export const DEFAULT_SORT: Sort = "for-you";

/** 0: an artist the user likes, or "interested" (wins over a disliked artist) · 1: the others · 2: a disliked artist.
 *  "Seen" doesn't count: marking a page seen would move the next events up, and "Next" would skip them (M20). */
function groupOf(event: Event, marks: UserMarks): 0 | 1 | 2 {
  if (marks.events[event.id]?.interested || hasArtistWith(event, marks, "like")) return 0;
  return hasArtistWith(event, marks, "dislike") ? 2 : 1;
}

export function sortEvents(events: Event[], sort: Sort, marks: UserMarks): Event[] {
  if (sort === "date") return events;
  const groups: [Event[], Event[], Event[]] = [[], [], []];
  for (const e of events) groups[groupOf(e, marks)].push(e);
  return groups.flat();
}
