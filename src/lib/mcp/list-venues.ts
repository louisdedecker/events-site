// The `list_venues` MCP tool's logic (task 026): the venues (with their city, task 030) and the categories, for
// "which venues do you cover?" questions; search_events takes a venue's name or code directly.
import { eventCategory } from "@/db/schema";
import { getVenues } from "@/lib/venues/get-venues";

export async function listVenues() {
  return {
    // [{ code: "ab", name: "Ancienne Belgique", city: "Brussels" }, …], only venues with current events
    venues: await getVenues(),
    categories: eventCategory.enumValues,
  };
}
