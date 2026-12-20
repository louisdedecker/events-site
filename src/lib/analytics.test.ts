import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EVENT_FIELDS, track, trackClick } from "./analytics";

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

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("track: events stay anonymous", () => {
  it("sends the allowed fields unchanged", () => {
    const sent = stubUmami();
    track("like-artist", { artist: "Stromae", on: true, loggedIn: false });
    expect(sent).toHaveBeenCalledExactlyOnceWith("like-artist", { artist: "Stromae", on: true, loggedIn: false });
  });

  it("sends an event without data", () => {
    const sent = stubUmami();
    track("login-send");
    expect(sent).toHaveBeenCalledExactlyOnceWith("login-send", undefined);
  });

  it("drops a field that isn't on the list, and still records the event", () => {
    const sent = stubUmami();
    const data: Record<string, string> = { type: "bug", email: "x", userId: "42" };
    track("feedback-sent", data);
    expect(sent).toHaveBeenCalledExactlyOnceWith("feedback-sent", { type: "bug" });
  });

  it.each([
    ["jane.doe@example.com", "[e-mail]"],
    ["concert jane.doe+x@example.com jazz", "concert [e-mail] jazz"],
    ["jane@exam", "[e-mail]"], // the search is sent after a pause: the address may not be finished
    ["jane%40example.com", "[e-mail]"],
    ["jazz @ botanique", "jazz @ botanique"],
  ])("removes an e-mail address from a value: %s", (q, expected) => {
    const sent = stubUmami();
    track("search", { q });
    expect(sent).toHaveBeenCalledExactlyOnceWith("search", { q: expected });
  });
});

// Reads the source files: what track() can't see at runtime.
describe("the source code keeps the statistics anonymous", () => {
  const src = join(process.cwd(), "src");
  const files = readdirSync(src, { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f) && !/\.(test|d)\.tsx?$/.test(f))
    .map((file) => ({ file, code: readFileSync(join(src, file), "utf8") }));
  const filesWith = (pattern: RegExp) => files.filter(({ code }) => pattern.test(code)).map(({ file }) => file);

  it("never calls identify(), which ties the visits to a person", () => {
    expect(filesWith(/\bidentify\b/)).toEqual([]);
  });

  it("only talks to the tracker through track()", () => {
    expect(filesWith(/\bwindow\??\.umami\??\./)).toEqual([join("lib", "analytics.ts")]);
    expect(filesWith(/data-umami-event/)).toEqual([]);
  });

  it("only uses allowed fields in data-track-… attributes", () => {
    const used = files.flatMap(({ code }) => [...code.matchAll(/\bdata-track-([a-z-]+)=[{"]/g)].map((m) => m[1]));
    const fields = used.map((name) => name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()));
    expect(fields.length).toBeGreaterThan(0);
    expect(fields.filter((f) => !(EVENT_FIELDS as readonly string[]).includes(f))).toEqual([]);
  });

  it("cuts the URLs at the ?", () => {
    expect(filesWith(/^\s*data-exclude-search="true"$/m)).toEqual([join("components", "analytics.tsx")]);
  });
});

describe("trackClick", () => {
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
