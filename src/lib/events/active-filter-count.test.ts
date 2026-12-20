import { describe, expect, it } from "vitest";
import { activeFilterCount } from "./active-filter-count";

const none = { q: "", category: "", venue: "", when: "", perPage: "25", show: "all", sort: "for-you", tag: "" };

describe("activeFilterCount", () => {
  it("is 0 when no filter is on", () => {
    expect(activeFilterCount(none)).toBe(0);
  });

  it("counts each narrowing filter on its own", () => {
    expect(activeFilterCount({ ...none, show: "interested" })).toBe(1);
    expect(activeFilterCount({ ...none, category: "concert" })).toBe(1);
    expect(activeFilterCount({ ...none, venue: "ab" })).toBe(1);
    expect(activeFilterCount({ ...none, when: "week" })).toBe(1);
    expect(activeFilterCount({ ...none, tag: "Pop" })).toBe(1);
  });

  it("counts all four together", () => {
    expect(activeFilterCount({ ...none, show: "new", category: "concert", venue: "ab", when: "month" })).toBe(4);
  });

  it("doesn't count the results per page, the order or the search", () => {
    expect(activeFilterCount({ ...none, sort: "date" })).toBe(0);
    expect(activeFilterCount({ ...none, perPage: "100" })).toBe(0);
    expect(activeFilterCount({ ...none, q: "jazz" })).toBe(0);
    expect(activeFilterCount({ ...none, perPage: "all", q: "jazz" })).toBe(0);
  });
});
