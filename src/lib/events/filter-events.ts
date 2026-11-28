// Category + free-text filters, applied in TypeScript AFTER getEvents() (task 00011, decision 2): the search must
// look at the translation that is shown, and a few hundred events filter in microseconds. Move to SQL (full-text
// search, pg_trgm) only if the data grows to tens of thousands of events.
import type { Event, EventCategory, IsoDate } from "@/types/events-entities";
import { dateRange, isInRange, todayInBelgium, type When } from "./date-range";

export interface EventFilters {
  category?: EventCategory;
  q?: string;
  /** "this week" / "this month" (task 00021); undefined = all time. */
  when?: When;
  /** Only events with a session today or later (or still running): the website, task 00022. The API keeps all. */
  upcoming?: boolean;
  /** The day `when` counts from; default today in Belgium. Passed in by the tests. */
  today?: IsoDate;
}

/** Lowercase, without accents: "Théâtre" → "theatre". NFD splits "é" into "e" + a combining accent mark. */
export function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/**
 * Keeps the events of `category` (if given), with a session in the `when` period (if given) or from today on
 * (`upcoming`), whose text contains
 * EVERY word of `q` (any order, ignoring case/accents).
 */
export function filterEvents(events: Event[], { category, q, when, upcoming, today }: EventFilters): Event[] {
  const words = q ? fold(q).split(/\s+/).filter(Boolean) : [];
  if (!category && !when && !upcoming && words.length === 0) return events;
  const day = today ?? todayInBelgium();
  // `when` already starts today; `upcoming` alone = from today, no end ("9999-12-31" sorts after any real date)
  const range = when ? dateRange(when, day) : upcoming ? { from: day, to: "9999-12-31" } : undefined;

  return events.filter((e) => {
    if (category && e.category !== category) return false;
    if (range && !isInRange(e, range)) return false;
    if (words.length === 0) return true;
    const haystack = fold([e.title, e.subtitle, e.description, ...(e.tags ?? [])].filter(Boolean).join(" "));
    return words.every((w) => haystack.includes(w));
  });
}
