import { describe, expect, it } from "vitest";
import { languageOrder } from "./languages";

describe("languageOrder", () => {
  it("puts the requested language first, then en → fr → nl without duplicates", () => {
    expect(languageOrder("fr")).toEqual(["fr", "en", "nl"]);
    expect(languageOrder("en")).toEqual(["en", "fr", "nl"]);
    expect(languageOrder("nl")).toEqual(["nl", "en", "fr"]);
  });

  it("accepts a language without scraped files (falls back to all three)", () => {
    expect(languageOrder("de")).toEqual(["de", "en", "fr", "nl"]);
  });
});
