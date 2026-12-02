import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { eventCategory } from "@/db/schema";
import { importEvents } from "@/lib/import/import-events";
import { resetDatabase } from "../../../test/db";
import { listVenues } from "./list-venues";

describe("listVenues (database)", () => {
  beforeAll(async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await resetDatabase();
    await importEvents({ dir: "test/fixtures/scraped" });
  });
  afterAll(() => vi.restoreAllMocks());

  it("returns the venues with current events (code + name + city, by name) and every category", async () => {
    const r = await listVenues();
    expect(r.venues).toEqual([
      { code: "ab", name: "Ancienne Belgique", city: "Brussels" },
      { code: "botanique", name: "Botanique", city: "Brussels" },
      { code: "trix", name: "Trix", city: "Antwerp" },
    ]);
    expect(r.categories).toEqual(eventCategory.enumValues);
  });
});
