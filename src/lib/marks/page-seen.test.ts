import { describe, expect, it } from "vitest";
import { pageAllSeen } from "./page-seen";

const m = (seen: boolean, interested = false) => ({ seen, interested });

describe("pageAllSeen", () => {
  it("is true when every event the 'mark all' button touches is seen (the interested ones are left out)", () => {
    expect(pageAllSeen([m(true), m(true)])).toBe(true);
    expect(pageAllSeen([m(true), m(false, true)])).toBe(true);
  });

  it("is false when an event that isn't interested is not seen", () => {
    expect(pageAllSeen([m(true), m(false)])).toBe(false);
  });

  it("is false when nothing is seen (an empty page, or only interested events)", () => {
    expect(pageAllSeen([])).toBe(false);
    expect(pageAllSeen([m(false, true)])).toBe(false);
  });
});
