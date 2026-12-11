import { describe, expect, it } from "vitest";
import { siteTitle } from "./site-title";

describe("siteTitle", () => {
  it("is 'Events in Belgium' without a category", () => {
    expect(siteTitle(undefined)).toBe("Events in Belgium");
    expect(siteTitle(null)).toBe("Events in Belgium");
    expect(siteTitle("")).toBe("Events in Belgium");
  });

  it("names the category", () => {
    expect(siteTitle("concert")).toBe("Concerts in Belgium");
    expect(siteTitle("comedy")).toBe("Comedy in Belgium");
    expect(siteTitle("other")).toBe("Other events in Belgium");
  });

  it("ignores an unknown category (a hand-typed URL), like the list does", () => {
    expect(siteTitle("opera")).toBe("Events in Belgium");
    expect(siteTitle("toString")).toBe("Events in Belgium");
  });
});
