import { describe, expect, it } from "vitest";
import { paginate } from "./paginate";
import { parsePage, parsePerPage } from "./params";

const list = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

describe("paginate", () => {
  it("returns the requested page", () => {
    const p = paginate(list(250), "100", 2);
    expect(p).toMatchObject({ page: 2, pageCount: 3, total: 250, from: 101, to: 200 });
    expect(p.items[0]).toBe(101);
  });

  it("returns a short last page", () => {
    expect(paginate(list(250), "100", 3)).toMatchObject({ from: 201, to: 250, pageCount: 3 });
  });

  it("clamps a page past the end to the last page", () => {
    expect(paginate(list(250), "200", 9)).toMatchObject({ page: 2, from: 201, to: 250 });
  });

  it("'all' shows everything on one page", () => {
    const p = paginate(list(888), "all", 3);
    expect(p).toMatchObject({ page: 1, pageCount: 1, from: 1, to: 888 });
  });

  it("handles an empty list", () => {
    expect(paginate([], "100", 1)).toMatchObject({ items: [], page: 1, pageCount: 1, total: 0, from: 0, to: 0 });
    expect(paginate([], "all", 1)).toMatchObject({ pageCount: 1, from: 0, to: 0 });
  });
});

describe("parsePerPage / parsePage", () => {
  const per = (qs: string) => parsePerPage(new URLSearchParams(qs));
  const page = (qs: string) => parsePage(new URLSearchParams(qs));

  it("accepts 25, 100, 200, all; defaults to 25", () => {
    expect(per("per_page=100")).toBe("100");
    expect(per("per_page=200")).toBe("200");
    expect(per("per_page=ALL")).toBe("all");
    expect(per("per_page=50")).toBe("25");
    expect(per("")).toBe("25");
  });

  it("accepts whole numbers ≥ 1; defaults to 1", () => {
    expect(page("page=3")).toBe(3);
    expect(page("page=0")).toBe(1);
    expect(page("page=-2")).toBe(1);
    expect(page("page=1.5")).toBe(1);
    expect(page("page=abc")).toBe(1);
    expect(page("")).toBe(1);
  });
});
