import { describe, expect, it } from "vitest";
import { tagsOf } from "./tags";

describe("tagsOf", () => {
  it("lists the tags, most used first, then A→Z", () => {
    expect(tagsOf([{ tags: ["Rock", "Pop"] }, { tags: ["Pop"] }, { tags: undefined }, { tags: ["Jazz"] }])).toEqual([
      "Pop",
      "Jazz",
      "Rock",
    ]);
  });

  it("merges spellings that differ in case or accents, keeping the most used one", () => {
    expect(tagsOf([{ tags: ["R&B"] }, { tags: ["R&b"] }, { tags: ["R&B"] }])).toEqual(["R&B"]);
  });

  it("keeps the selected tag even when no event has it", () => {
    expect(tagsOf([{ tags: ["Pop"] }], "Ska")).toEqual(["Ska", "Pop"]);
    expect(tagsOf([{ tags: ["Pop"] }], "pop")).toEqual(["Pop"]);
  });
});
