import { describe, expect, it } from "vitest";
import { changedFilters } from "./changed-filters";

const none = { q: "", category: "", venue: "", when: "", perPage: "25", show: "new", sort: "for-you", tag: "" };

describe("changedFilters", () => {
  it("is empty when nothing changed (spaces around the search don't count)", () => {
    expect(changedFilters(none, { ...none, q: "  " })).toEqual([]);
    expect(changedFilters({ ...none, q: "jazz" }, { ...none, q: " jazz " })).toEqual([]);
  });

  it("gives one event for one changed filter", () => {
    expect(changedFilters(none, { ...none, venue: "ab" })).toEqual([{ name: "filter", data: { venue: "ab" } }]);
  });

  it("gives one event per changed filter, the search under its own name", () => {
    expect(changedFilters(none, { ...none, q: " jazz ", category: "concert" })).toEqual([
      { name: "search", data: { q: "jazz" } },
      { name: "filter", data: { category: "concert" } },
    ]);
  });

  it("sends all for a filter that is cleared", () => {
    expect(changedFilters({ ...none, when: "week" }, none)).toEqual([{ name: "filter", data: { when: "all" } }]);
  });

  it("sends the number of results per page", () => {
    expect(changedFilters(none, { ...none, perPage: "50" })).toEqual([{ name: "filter", data: { perPage: "50" } }]);
  });

  it("sends the order", () => {
    expect(changedFilters(none, { ...none, sort: "date" })).toEqual([{ name: "filter", data: { sort: "date" } }]);
    expect(changedFilters({ ...none, sort: "date" }, none)).toEqual([{ name: "filter", data: { sort: "for-you" } }]);
  });

  it("sends nothing for an emptied search", () => {
    expect(changedFilters({ ...none, q: "jazz" }, none)).toEqual([]);
  });
});
