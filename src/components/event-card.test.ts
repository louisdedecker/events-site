import { describe, expect, it } from "vitest";
import { eventDetailHref } from "./event-card";

describe("eventDetailHref", () => {
  it("encodes the id (it contains a colon); the language is added by the i18n router", () => {
    expect(eventDetailHref("ab:123")).toBe("/events/ab%3A123");
  });
});
