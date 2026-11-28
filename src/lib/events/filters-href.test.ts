import { describe, expect, it } from "vitest";
import { filtersHref } from "./filters-href";

const none = { q: "", category: "", venue: "", language: "en", perPage: "100" };

describe("filtersHref", () => {
  it("is the plain /events when every filter is empty or the default", () => {
    expect(filtersHref(none)).toBe("/events");
  });

  it("keeps the set filters, trims the search, leaves out empty values and defaults", () => {
    expect(filtersHref({ ...none, q: " jazz ", category: "concert", language: "fr" })).toBe(
      "/events?q=jazz&category=concert&language=fr",
    );
  });

  it("uses per_page as the parameter name", () => {
    expect(filtersHref({ ...none, perPage: "all" })).toBe("/events?per_page=all");
  });

  it("encodes the values", () => {
    expect(filtersHref({ ...none, q: "rock & roll", venue: "ab" })).toBe("/events?q=rock+%26+roll&venue=ab");
  });
});
