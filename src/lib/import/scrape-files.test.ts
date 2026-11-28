import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { listScrapeFiles, readScrapeFile } from "./scrape-files";

const FIXTURES = path.resolve("test/fixtures/scraped");

describe("listScrapeFiles", () => {
  it("keeps only names matching scraped-events-<language>-<venue>.json, parsing language and venue", async () => {
    const files = await listScrapeFiles(FIXTURES);
    expect(files.map((f) => [f.language, f.venue])).toEqual([
      ["en", "ab"],
      ["en", "botanique"],
      ["en", "broken"],
      ["fr", "ab"],
      ["nl", "trix"],
    ]);
    expect(files.some((f) => f.fileName === "README.txt")).toBe(false);
  });
});

describe("readScrapeFile", () => {
  let dir: string;
  beforeAll(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "bel-events-"));
    vi.spyOn(console, "warn").mockImplementation(() => {}); // the skipped files log a warning: keep the output clean
  });
  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it("reads a valid envelope", async () => {
    const data = await readScrapeFile(path.join(FIXTURES, "scraped-events-en-ab.json"));
    expect(data?.sourceName).toBe("Ancienne Belgique");
    expect(data?.events).toHaveLength(2);
  });

  it("accepts the older array-wrapped form [ { …envelope } ]", async () => {
    const data = await readScrapeFile(path.join(FIXTURES, "scraped-events-en-botanique.json"));
    expect(data?.source).toBe("botanique");
  });

  it("returns null for invalid JSON instead of throwing", async () => {
    expect(await readScrapeFile(path.join(FIXTURES, "scraped-events-en-broken.json"))).toBeNull();
  });

  it("returns null for an unknown schemaVersion or a missing envelope field", async () => {
    const v2 = path.join(dir, "scraped-events-en-v2.json");
    await writeFile(v2, JSON.stringify({ schemaVersion: 2, sourceName: "x", sourceUrl: "x", scrapedAt: "x", events: [] }));
    expect(await readScrapeFile(v2)).toBeNull();

    const noName = path.join(dir, "scraped-events-en-noname.json");
    await writeFile(noName, JSON.stringify({ schemaVersion: 1, sourceUrl: "x", scrapedAt: "x", events: [] }));
    expect(await readScrapeFile(noName)).toBeNull();
  });

  it("returns null for a file that doesn't exist", async () => {
    expect(await readScrapeFile(path.join(dir, "missing.json"))).toBeNull();
  });
});
