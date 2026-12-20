// The /events URL for a set of filters (task 016). Used by the filter bar when a filter changes.
// Empty values are left out (= all), and so is the default per_page (DEFAULT_PER_PAGE): shorter URLs.
// No language (task 019): it's the URL's /<locale>/ prefix, added by the i18n router (src/i18n/navigation.ts).
// `page` is never kept: new filters always start at page 1 (task 012).
import { DEFAULT_SHOW } from "@/lib/marks/filter-by-show";
import { DEFAULT_SORT, type Sort } from "@/lib/marks/sort-events";
import { DEFAULT_PER_PAGE } from "./per-page";

export interface FilterValues {
  q: string;
  category: string;
  venue: string;
  /** "", "week" or "month" (task 021) */
  when: string;
  perPage: string;
  /** "all" (default, left out of the URL), "new", "seen"… (task 028, logged-in users) */
  show: string;
  /** "for-you" (default, left out of the URL) or "date" (feature 004, logged-in users) */
  sort: string;
  /** "" (every tag) or a tag of the events, "Pop" (2026-12-16) */
  tag: string;
}

const DEFAULTS: Partial<FilterValues> = { perPage: DEFAULT_PER_PAGE, show: DEFAULT_SHOW, sort: DEFAULT_SORT };
const PARAM: Record<keyof FilterValues, string> = {
  q: "q",
  category: "category",
  venue: "venue",
  when: "when",
  perPage: "per_page",
  show: "show",
  sort: "sort",
  tag: "tag",
};

/** Only a tag, the other filters at their default: where a tag on a card leads ("/events?tag=Pop"). The order the
 *  user chose stays: it hides nothing, it's not a filter (feature 004). */
export function tagHref(tag: string, sort: Sort = DEFAULT_SORT): string {
  return filtersHref({
    q: "",
    category: "",
    venue: "",
    when: "",
    perPage: DEFAULT_PER_PAGE,
    show: DEFAULT_SHOW,
    sort,
    tag,
  });
}

/** { q: " jazz ", category: "concert", venue: "", perPage: "25" } → "/events?q=jazz&category=concert" */
export function filtersHref(values: FilterValues): string {
  const params = new URLSearchParams();
  for (const key of Object.keys(PARAM) as (keyof FilterValues)[]) {
    const value = values[key].trim();
    if (value && value !== DEFAULTS[key]) params.set(PARAM[key], value);
  }
  const qs = params.toString();
  return qs ? `/events?${qs}` : "/events";
}
