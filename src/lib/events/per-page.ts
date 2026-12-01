// Allowed values of `per_page` on /events (task 012), in a module without imports so client components
// (the filter bar, filtersHref) can use them without pulling the DB schema into the browser bundle.

/** "all" = no paging. */
export const PER_PAGE_OPTIONS = ["25", "100", "200", "all"] as const;
export type PerPage = (typeof PER_PAGE_OPTIONS)[number];
/** The default `per_page`: used by the parser, the URL builder (left out of URLs) and the reset button. */
export const DEFAULT_PER_PAGE: PerPage = "25";
