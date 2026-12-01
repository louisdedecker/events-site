import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { importEvents } from "@/lib/import/import-events";
import { resetDatabase } from "../../../test/db";
import { imageOrigins } from "./image-origins";

describe("imageOrigins (database)", () => {
  beforeAll(async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await resetDatabase();
    await importEvents({ dir: "test/fixtures/scraped" });
  });
  afterAll(() => vi.restoreAllMocks());

  it("returns each image origin once, without the path (the cards page's CSP, task 031)", async () => {
    expect(await imageOrigins()).toEqual(["https://www.abconcerts.be"]);
  });
});
