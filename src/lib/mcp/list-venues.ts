// The `list_venues` MCP tool's logic (task 026): the valid venue codes and categories, so the model doesn't guess
// ("ancienne-belgique"? "AB"?) and find nothing.
import { eventCategory } from "@/db/schema";
import { getVenues } from "@/lib/venues/get-venues";

export async function listVenues() {
  return {
    venues: await getVenues(), // [{ code: "ab", name: "Ancienne Belgique" }, …], only venues with current events
    categories: eventCategory.enumValues,
  };
}
