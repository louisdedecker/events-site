// The /events URL for a set of filters (task 00016). Used by the filter bar when a filter changes.
// Empty values are left out (= all), and so is the default per_page "100": shorter URLs.
// No language (task 00019): it's the URL's /<locale>/ prefix, added by the i18n router (src/i18n/navigation.ts).
// `page` is never kept: new filters always start at page 1 (task 00012).
export interface FilterValues {
  q: string;
  category: string;
  venue: string;
  /** "", "week" or "month" (task 00021) */
  when: string;
  perPage: string;
}

const DEFAULTS: Partial<FilterValues> = { perPage: "100" };
const PARAM: Record<keyof FilterValues, string> = {
  q: "q",
  category: "category",
  venue: "venue",
  when: "when",
  perPage: "per_page",
};

/** { q: " jazz ", category: "concert", venue: "", perPage: "100" } → "/events?q=jazz&category=concert" */
export function filtersHref(values: FilterValues): string {
  const params = new URLSearchParams();
  for (const key of Object.keys(PARAM) as (keyof FilterValues)[]) {
    const value = values[key].trim();
    if (value && value !== DEFAULTS[key]) params.set(PARAM[key], value);
  }
  const qs = params.toString();
  return qs ? `/events?${qs}` : "/events";
}
