import { describe, expect, it } from "vitest";
import { withoutLocale } from "./language-switcher";

describe("withoutLocale", () => {
  it("drops the language prefix and keeps the rest of the URL", () => {
    expect(withoutLocale("/fr/events", "?q=jazz")).toBe("/events?q=jazz");
    expect(withoutLocale("/nl/events/ab%3A1", "")).toBe("/events/ab%3A1");
  });

  it("gives / for the language's home page", () => {
    expect(withoutLocale("/en", "")).toBe("/");
  });

  it("leaves a path that doesn't start with a language alone", () => {
    expect(withoutLocale("/events", "")).toBe("/events");
  });
});
