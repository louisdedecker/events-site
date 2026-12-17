import { describe, expect, it } from "vitest";
import { adminFiltersQuery, parseAdminFilters } from "./filters";

describe("parseAdminFilters (M16)", () => {
  it("nothing in the URL → all types, all statuses", () => {
    expect(parseAdminFilters({})).toEqual({});
  });

  it("known values are kept", () => {
    expect(parseAdminFilters({ type: "bug", status: "new" })).toEqual({ type: "bug", status: "new" });
    expect(parseAdminFilters({ type: "venue" })).toEqual({ type: "venue" });
    expect(parseAdminFilters({ status: "done" })).toEqual({ status: "done" });
  });

  it("unknown values → all", () => {
    expect(parseAdminFilters({ type: "spam", status: "archived" })).toEqual({});
    expect(parseAdminFilters({ type: "", status: "NEW" })).toEqual({});
    expect(parseAdminFilters({ type: "bug", status: "x" })).toEqual({ type: "bug" });
  });

  it("a value given twice (?type=bug&type=other) → the first one", () => {
    expect(parseAdminFilters({ type: ["bug", "other"] })).toEqual({ type: "bug" });
    expect(parseAdminFilters({ type: ["x", "bug"] })).toEqual({});
  });
});

describe("adminFiltersQuery", () => {
  it("only the chosen filters, in a fixed order", () => {
    expect(adminFiltersQuery({})).toBe("");
    expect(adminFiltersQuery({ status: "new", type: "bug" })).toBe("?type=bug&status=new");
    expect(adminFiltersQuery({ status: "read" })).toBe("?status=read");
  });
});
