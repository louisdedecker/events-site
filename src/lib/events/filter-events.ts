// Category + free-text filters, applied in TypeScript AFTER getEvents() (task 011, decision 2): the search must
// look at the translation that is shown, and a few hundred events filter in microseconds. Move to SQL (full-text
// search, pg_trgm) only if the data grows to tens of thousands of events.
import type { Event, EventCategory, IsoDate } from "@/types/events-entities";
import { eventArtists } from "@/lib/marks/artists";
import { dateRange, isInRange, todayInBelgium, type When } from "./date-range";

export interface EventFilters {
  category?: EventCategory;
  q?: string;
  /** "this week" / "this month" (task 021); undefined = all time. */
  when?: When;
  /** First / last day, "YYYY-MM-DD", both included (GET /api/events `from` / `to`). Either one replaces `when`. */
  from?: IsoDate;
  to?: IsoDate;
  /** Only events with a session today or later (or still running): the website, task 022. The API keeps all. */
  upcoming?: boolean;
  /** The day `when` counts from; default today in Belgium. Passed in by the tests. */
  today?: IsoDate;
  /** Does `q` also look in the description? Default yes (API, MCP: Claude searches "jazz" in the venue's text). The
   *  website says no (2026-12-16): a word mentioned somewhere in a long text gave surprising results. */
  inDescription?: boolean;
  /** Only events with this tag ("Pop"), ignoring case and accents (the website's tag filter, 2026-12-16). */
  tag?: string;
}

/** Lowercase, without accents: "Théâtre" → "theatre". NFD splits "é" into "e" + a combining accent mark. */
export function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/**
 * Keeps the events of `category` (if given), with a session between `from` and `to` (if given), else in the `when`
 * period (if given), else from today on (`upcoming`), with the tag `tag` (if given), whose text contains
 * EVERY word of `q` (any order, ignoring case/accents). The text: title, subtitle, artists (participants), venue,
 * city, tags, and the description unless `inDescription` is false.
 */
export function filterEvents(events: Event[], filters: EventFilters): Event[] {
  const { category, q, when, from, to, upcoming, today, inDescription = true, tag } = filters;
  const words = q ? fold(q).split(/\s+/).filter(Boolean) : [];
  const tagKey = tag ? fold(tag.trim()) : "";
  if (!category && !when && !from && !to && !upcoming && !tagKey && words.length === 0) return events;
  const day = today ?? todayInBelgium();
  // `from` / `to` win over `when`; a missing side is open ("0000-01-01" / "9999-12-31" sort before / after any real
  // date). `when` already starts today; `upcoming` alone = from today, no end
  const range =
    from || to
      ? { from: from ?? "0000-01-01", to: to ?? "9999-12-31" }
      : when
        ? dateRange(when, day)
        : upcoming
          ? { from: day, to: "9999-12-31" }
          : undefined;
  if (range && range.from > range.to) return []; // from after to: an empty period (isInRange would let exhibitions in)

  return events.filter((e) => {
    if (category && e.category !== category) return false;
    if (range && !isInRange(e, range)) return false;
    if (tagKey && !(e.tags ?? []).some((t) => fold(t) === tagKey)) return false;
    if (words.length === 0) return true;
    const haystack = fold(
      [
        e.title,
        e.subtitle,
        inDescription ? e.description : undefined,
        ...eventArtists(e).map((p) => p.name),
        e.location.venue,
        e.location.city,
        ...(e.tags ?? []),
      ]
        .filter(Boolean)
        .join(" "),
    );
    return words.every((w) => haystack.includes(w));
  });
}
