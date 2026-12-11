import { describe, expect, it } from "vitest";
import { siteTitleKey } from "./site-title";

// the key of the title in translations/*.json ("siteTitle.<key>"): the texts are translated, the choice is tested here
describe("siteTitleKey", () => {
  it("is 'all' without a category", () => {
    expect(siteTitleKey(undefined)).toBe("all");
    expect(siteTitleKey(null)).toBe("all");
    expect(siteTitleKey("")).toBe("all");
  });

  it("is the category", () => {
    expect(siteTitleKey("concert")).toBe("concert");
    expect(siteTitleKey("other")).toBe("other");
  });

  it("ignores an unknown category (a hand-typed URL), like the list does", () => {
    expect(siteTitleKey("opera")).toBe("all");
    expect(siteTitleKey("toString")).toBe("all");
  });
});
