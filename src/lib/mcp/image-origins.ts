// The image origins of the event cards page (task 031). The host shows the page in a sandboxed iframe whose CSP
// blocks every outside image unless the page's resource lists its origin (`_meta.ui.csp.resourceDomains`). Venue
// images come from each venue's site (and sometimes a CDN), so the list is read from the database: a new venue
// works without a code change.
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { events } from "@/db/schema";

/** ["https://www.abconcerts.be", "https://cdn.botanique.be", …]: the origins of every event image, sorted. */
export async function imageOrigins(): Promise<string[]> {
  // substring(… from regex) keeps the part that matches: "https://host[:port]" without the path
  const origin = sql<string | null>`substring(${events.thumbnail} from '^https?://[^/?#]+')`;
  const imageOrigin = sql<string | null>`substring(${events.image} from '^https?://[^/?#]+')`;
  const rows = await getDb()
    .selectDistinct({ thumb: origin, image: imageOrigin })
    .from(events);
  const set = new Set<string>();
  for (const r of rows) {
    if (r.thumb) set.add(r.thumb.toLowerCase());
    if (r.image) set.add(r.image.toLowerCase());
  }
  return [...set].sort();
}
