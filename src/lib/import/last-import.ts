// When was the data last imported? Shown in the site's footer (task 019).
import { max } from "drizzle-orm";
import { getDb } from "@/db";
import { scrapeFiles } from "@/db/schema";
import { cacheEventsData } from "@/lib/events/cache";

/**
 * The most recent scrape_files.imported_at (= the last POST /api/events/fetch), null before the first import.
 * Cached with the events (task 033): the import clears both, so the footer date always matches the list.
 */
export async function getLastImport(): Promise<Date | null> {
  "use cache";
  cacheEventsData();
  // select max(imported_at) from scrape_files
  const [row] = await getDb().select({ at: max(scrapeFiles.importedAt) }).from(scrapeFiles);
  return row?.at ?? null;
}
