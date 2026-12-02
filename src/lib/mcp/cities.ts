// City names for the `city` argument of search_events (task 030). `events.city` has one spelling per city
// ("Brussels", "Antwerp", "Liège"); users write it in their own language.
import { fold } from "@/lib/events/filter-events";

/** Other names → our spelling. Both sides folded (lowercase, no accents): "Lüttich" is looked up as "luttich". */
const CITY_ALIASES = new Map([
  ["bruxelles", "brussels"],
  ["brussel", "brussels"],
  ["antwerpen", "antwerp"],
  ["anvers", "antwerp"],
  ["luik", "liege"],
  ["luttich", "liege"],
  ["gent", "ghent"],
  ["gand", "ghent"],
]);

/** "Antwerpen", "Anvers", " antwerp " → "antwerp": compare two cities with it, don't show it. */
export function normalizeCity(input: string): string {
  const city = fold(input.trim());
  return CITY_ALIASES.get(city) ?? city;
}
