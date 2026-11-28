// The ONLY code in the project that reads the scraped JSON files (everything else reads PostgreSQL).
// Format and naming rules: events-documentation.md §2 and §5 in the scraper project.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { ScrapeResult } from "@/types/events-entities";

/** scraped-events-<language>-<venue code>.json → group 1 = language, group 2 = venue code. */
const FILE_RE = /^scraped-events-([a-z]{2})-([a-z0-9-]+)\.json$/;

export interface ScrapeFile {
  language: string;
  venue: string;
  fileName: string;
  filePath: string;
}

/** Lists the scrape files of a folder. The venue list is never hard-coded: a new venue appears with its file. */
export async function listScrapeFiles(dir: string): Promise<ScrapeFile[]> {
  const names = await readdir(dir);
  return names.sort().flatMap((fileName) => {
    const m = FILE_RE.exec(fileName);
    return m ? [{ language: m[1], venue: m[2], fileName, filePath: path.join(dir, fileName) }] : [];
  });
}

/**
 * Reads and checks one file. Returns null (and logs why) when it can't be read, isn't a valid envelope,
 * or has an unknown schemaVersion: a broken or newer-format file must not stop or corrupt the import.
 */
export async function readScrapeFile(filePath: string): Promise<ScrapeResult | null> {
  try {
    const raw: unknown = JSON.parse(await readFile(filePath, "utf8"));
    // Older files wrap the envelope in an array: [ { …envelope } ]. Accept both.
    const data = (Array.isArray(raw) ? raw[0] : raw) as Partial<ScrapeResult> | undefined;
    if (!data || typeof data !== "object" || !Array.isArray(data.events)) {
      console.warn(`[import] skipping ${filePath}: not a ScrapeResult envelope`);
      return null;
    }
    if (data.schemaVersion !== 1) {
      console.warn(`[import] skipping ${filePath}: unknown schemaVersion ${String(data.schemaVersion)}`);
      return null;
    }
    if (typeof data.sourceName !== "string" || typeof data.sourceUrl !== "string" || typeof data.scrapedAt !== "string") {
      console.warn(`[import] skipping ${filePath}: missing sourceName / sourceUrl / scrapedAt`);
      return null;
    }
    return data as ScrapeResult;
  } catch (err) {
    console.warn(`[import] skipping unreadable file ${filePath}:`, err);
    return null;
  }
}
