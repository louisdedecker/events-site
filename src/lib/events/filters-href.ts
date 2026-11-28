// The /events URL for a set of filters (task 00016). Used by the filter bar when a filter changes.
// Empty values are left out (= all), and so are the defaults (language "en", per_page "100"): shorter URLs.
// `page` is never kept: new filters always start at page 1 (task 00012).
export interface FilterValues {
  q: string;
  category: string;
  venue: string;
  language: string;
  perPage: string;
}

const DEFAULTS: Partial<FilterValues> = { language: "en", perPage: "100" };
const PARAM: Record<keyof FilterValues, string> = {
  q: "q",
  category: "category",
  venue: "venue",
  language: "language",
  perPage: "per_page",
};

/** { q: " jazz ", category: "concert", venue: "", language: "fr", perPage: "100" } → "/events?q=jazz&category=concert&language=fr" */
export function filtersHref(values: FilterValues): string {
  const params = new URLSearchParams();
  for (const key of Object.keys(PARAM) as (keyof FilterValues)[]) {
    const value = values[key].trim();
    if (value && value !== DEFAULTS[key]) params.set(PARAM[key], value);
  }
  const qs = params.toString();
  return qs ? `/events?${qs}` : "/events";
}
