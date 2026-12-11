// The site's title (top bar, browser tab): it follows the category filter. English in every language, like the
// title always was (website-specs.md, "Site title"). No import of the database schema: the top bar's title is a
// Client Component, this file goes to the browser.
import type { EventCategory } from "@/types/events-entities";

const ALL = "Events in Belgium";

/** Per category, the plural that reads well in a title ("Concerts", not "Concert"). */
const BY_CATEGORY: Record<EventCategory, string> = {
  concert: "Concerts in Belgium",
  movie: "Movies in Belgium",
  theatre: "Theatre in Belgium",
  comedy: "Comedy in Belgium",
  dance: "Dance in Belgium",
  exhibition: "Exhibitions in Belgium",
  festival: "Festivals in Belgium",
  workshop: "Workshops in Belgium",
  other: "Other events in Belgium",
};

/** "concert" → "Concerts in Belgium"; no category, or an unknown one (a hand-typed URL) → "Events in Belgium". */
export function siteTitle(category: string | null | undefined): string {
  return category && Object.hasOwn(BY_CATEGORY, category) ? BY_CATEGORY[category as EventCategory] : ALL;
}

export const DEFAULT_SITE_TITLE = ALL;
