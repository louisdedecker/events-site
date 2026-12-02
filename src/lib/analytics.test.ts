import { afterEach, describe, expect, it, vi } from "vitest";
import { trackClick } from "./analytics";

/** The tests run in Node (no browser): a stand-in for a clicked element inside (or not) a [data-track] element. */
function clicked(dataset?: Record<string, string>): Element {
  return { closest: () => (dataset ? { dataset } : null) } as unknown as Element;
}

/** Stands in for the tracker script: `window.umami`. */
function stubUmami() {
  const track = vi.fn();
  vi.stubGlobal("window", { umami: { track } });
  return track;
}

describe("trackClick", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends the event of the clicked element, with its data", () => {
    const track = stubUmami();
    // <a data-track="event-link" data-track-event="ab:1" data-track-venue="ab" data-seen="true">
    trackClick(clicked({ track: "event-link", trackEvent: "ab:1", trackVenue: "ab", seen: "true" }));
    expect(track).toHaveBeenCalledExactlyOnceWith("event-link", { event: "ab:1", venue: "ab" });
  });

  it("sends nothing outside a [data-track] element", () => {
    const track = stubUmami();
    trackClick(clicked());
    expect(track).not.toHaveBeenCalled();
  });

  it("does nothing, without an error, when the tracker isn't there (dev, ad blocker)", () => {
    vi.stubGlobal("window", {});
    expect(() => trackClick(clicked({ track: "home" }))).not.toThrow();
  });
});
