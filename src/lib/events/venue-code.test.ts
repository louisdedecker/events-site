import { describe, expect, it } from "vitest";
import { venueCode } from "./venue-code";

describe("venueCode", () => {
  it("is the part of the event id before the first colon", () => {
    expect(venueCode("cirque-royal:a:1")).toBe("cirque-royal");
  });
});
