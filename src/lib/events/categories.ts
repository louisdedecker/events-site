// The category dropdown on /events (task 00016): only the categories that have events, not the whole enum.
import { eventCategory } from "@/db/schema";
import type { Event } from "@/types/events-entities";

/**
 * The categories found in `events`, in the enum's order, plus `selected` (so the current filter is always an option,
 * even when nothing matches it any more). [concert, other, concert], undefined → ["concert", "other"]
 */
export function categoriesOf(events: Pick<Event, "category">[], selected?: string): string[] {
  const found = new Set<string>(events.map((e) => e.category));
  if (selected) found.add(selected);
  return eventCategory.enumValues.filter((c) => found.has(c));
}
