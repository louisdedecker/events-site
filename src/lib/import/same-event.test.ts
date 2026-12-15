import { describe, expect, it } from "vitest";
import type { Event } from "@/types/events-entities";
import { SameEventIds, sameEventKey } from "./same-event";

const event = (id: string, image: string | undefined, start = "2027-01-29T19:30:00+01:00") =>
  ({ id, image, sessions: [{ start, date: start.slice(0, 10), status: "available" }] }) as unknown as Event;

describe("sameEventKey", () => {
  it("is null without an image", () => {
    expect(sameEventKey("trix", event("trix:a", undefined))).toBeNull();
  });
});

describe("SameEventIds", () => {
  it("stores a translated slug under the id met first (trix en / nl)", () => {
    const ids = new SameEventIds();
    expect(ids.idFor("trix", "en", event("trix:almost-monday-1", "img.webp"))).toBe("trix:almost-monday-1");
    expect(ids.idFor("trix", "nl", event("trix:almost-monday", "img.webp"))).toBe("trix:almost-monday-1");
  });

  it("keeps the id when the scraper gave the same id in every language", () => {
    const ids = new SameEventIds();
    ids.idFor("om", "en", event("om:3605", "img"));
    expect(ids.idFor("om", "fr", event("om:3605", "img"))).toBe("om:3605");
    // a different event with the same image and start (om-liege has some) keeps its own id too
    ids.idFor("om", "en", event("om:3610", "img"));
    expect(ids.idFor("om", "fr", event("om:3610", "img"))).toBe("om:3610");
  });

  it("doesn't merge two look-alike events of the same file", () => {
    const ids = new SameEventIds();
    ids.idFor("v", "en", event("v:a", "img"));
    expect(ids.idFor("v", "en", event("v:b", "img"))).toBe("v:b");
  });

  it("doesn't merge across venues, images or start times", () => {
    const ids = new SameEventIds();
    ids.idFor("lotto", "en", event("lotto:swan-lake", "img"));
    expect(ids.idFor("forest", "nl", event("forest:zwanenmeer", "img"))).toBe("forest:zwanenmeer");
    expect(ids.idFor("lotto", "nl", event("lotto:zwanenmeer", "other"))).toBe("lotto:zwanenmeer");
    expect(ids.idFor("lotto", "fr", event("lotto:lac", "img", "2027-02-01T20:00:00+01:00"))).toBe("lotto:lac");
  });
});
