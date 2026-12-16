// The number on the phone's "Filters · N" button (feature 002, M16): how many filters narrow the list, i.e. are off
// their default. Counted: show (default "All events"), category, venue, time, tag. Not counted: the search (it has its own
// field next to the button) and the results per page (it doesn't narrow the list).
import { DEFAULT_SHOW } from "@/lib/marks/filter-by-show";
import type { FilterValues } from "./filters-href";

export function activeFilterCount(values: FilterValues): number {
  return [
    values.show !== DEFAULT_SHOW,
    values.category !== "",
    values.venue !== "",
    values.when !== "",
    values.tag !== "",
  ].filter(Boolean).length;
}
