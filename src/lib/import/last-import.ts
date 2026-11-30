// When was the data last imported? Shown in the site's footer (task 019).
import { max } from "drizzle-orm";
import { getDb } from "@/db";
import { scrapeFiles } from "@/db/schema";

/** The most recent scrape_files.imported_at (= the last POST /api/events/fetch), null before the first import. */
export async function getLastImport(): Promise<Date | null> {
  // select max(imported_at) from scrape_files
  const [row] = await getDb().select({ at: max(scrapeFiles.importedAt) }).from(scrapeFiles);
  return row?.at ?? null;
}
