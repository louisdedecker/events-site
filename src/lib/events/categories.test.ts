import { describe, expect, it } from "vitest";
import { categoriesOf } from "./categories";

describe("categoriesOf", () => {
  it("keeps only the categories that have events, in the enum's order, without duplicates", () => {
    expect(categoriesOf([{ category: "other" }, { category: "concert" }, { category: "other" }])).toEqual([
      "concert",
      "other",
    ]);
  });

  it("always includes the selected category, even without events", () => {
    expect(categoriesOf([{ category: "concert" }], "movie")).toEqual(["concert", "movie"]);
  });

  it("is empty without events", () => {
    expect(categoriesOf([])).toEqual([]);
  });
});
