import type { FilterValues } from "./filters-href";

/** The analytics events of a filter change (task 034): { venue: "" } → { venue: "ab" } gives `filter` { venue: "ab" }. */
export function changedFilters(before: FilterValues, after: FilterValues) {
  return (Object.keys(after) as (keyof FilterValues)[])
    .map((key) => ({ key, from: before[key].trim(), to: after[key].trim() }))
    .filter(({ from, to }) => from !== to)
    .filter(({ key, to }) => key !== "q" || to) // an emptied search is not a search
    .map(({ key, to }) => ({ name: key === "q" ? "search" : "filter", data: { [key]: to || "all" } }));
}
