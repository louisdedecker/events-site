import { describe, expect, it } from "vitest";
import { filtersHref, tagHref } from "./filters-href";

const none = { q: "", category: "", venue: "", when: "", perPage: "25", show: "all", sort: "for-you", tag: "" };

describe("filtersHref", () => {
  it("is the plain /events when every filter is empty or the default", () => {
    expect(filtersHref(none)).toBe("/events");
  });

  it("keeps the set filters, trims the search, leaves out empty values and defaults", () => {
    expect(filtersHref({ ...none, q: " jazz ", category: "concert" })).toBe("/events?q=jazz&category=concert");
  });

  it("uses per_page as the parameter name", () => {
    expect(filtersHref({ ...none, perPage: "all" })).toBe("/events?per_page=all");
  });

  it("encodes the values", () => {
    expect(filtersHref({ ...none, q: "rock & roll", venue: "ab" })).toBe("/events?q=rock+%26+roll&venue=ab");
  });

  it("adds the date filter after the venue", () => {
    expect(filtersHref({ ...none, venue: "ab", when: "week" })).toBe("/events?venue=ab&when=week");
  });

  it("leaves out show=all (the default) and keeps the other show values (task 028)", () => {
    expect(filtersHref({ ...none, show: "all" })).toBe("/events");
    expect(filtersHref({ ...none, show: "new" })).toBe("/events?show=new");
    expect(filtersHref({ ...none, category: "concert", show: "liked" })).toBe("/events?category=concert&show=liked");
  });

  it("leaves out the default order and keeps sort=date with the other filters (feature 004, M19)", () => {
    expect(filtersHref({ ...none, sort: "for-you" })).toBe("/events");
    expect(filtersHref({ ...none, venue: "ab", show: "new", sort: "date" })).toBe("/events?venue=ab&show=new&sort=date");
  });

  it("adds the tag last; tagHref keeps only the tag", () => {
    expect(filtersHref({ ...none, venue: "ab", tag: "R&B" })).toBe("/events?venue=ab&tag=R%26B");
    expect(tagHref("Pop")).toBe("/events?tag=Pop");
  });

  it("tagHref keeps the chosen order: it hides nothing, it's not a filter (feature 004, M19)", () => {
    expect(tagHref("Pop", "date")).toBe("/events?sort=date&tag=Pop");
    expect(tagHref("Pop", "for-you")).toBe("/events?tag=Pop");
  });
});
