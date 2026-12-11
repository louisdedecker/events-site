// The site's title (top bar, browser tab): it follows the category filter, in the site's language (translations/
// *.json, "siteTitle": "Concerts in Belgium", "Concerts en Belgique", "Concerten in België"). This file only picks
// the key; no import of the database schema: the top bar's title is a Client Component, this file goes to the browser.
import type { EventCategory } from "@/types/events-entities";

export type SiteTitleKey = EventCategory | "all";

const CATEGORIES: readonly EventCategory[] = [
  "concert", "movie", "theatre", "comedy", "dance", "exhibition", "festival", "workshop", "other",
];

/** "concert" → "concert"; no category, or an unknown one (a hand-typed URL) → "all". */
export function siteTitleKey(category: string | null | undefined): SiteTitleKey {
  return CATEGORIES.includes(category as EventCategory) ? (category as EventCategory) : "all";
}
