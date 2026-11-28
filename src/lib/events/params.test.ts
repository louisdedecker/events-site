import { describe, expect, it } from "vitest";
import { parseLanguage, sanitize } from "./params";

describe("sanitize", () => {
  it("lowercases and keeps only [a-z0-9-]", () => {
    expect(sanitize("AB")).toBe("ab");
    expect(sanitize("forest-national")).toBe("forest-national");
    expect(sanitize("../x")).toBe("x");
    expect(sanitize("ab'; drop table events;--")).toBe("abdroptableevents--");
  });

  it("returns undefined for missing or empty values", () => {
    expect(sanitize(null)).toBeUndefined();
    expect(sanitize("")).toBeUndefined();
    expect(sanitize("../")).toBeUndefined();
  });
});

describe("parseLanguage", () => {
  const lang = (qs: string) => parseLanguage(new URLSearchParams(qs));

  it("reads language, or its alias languages", () => {
    expect(lang("language=FR")).toBe("fr");
    expect(lang("languages=nl")).toBe("nl");
  });

  it("falls back to en when missing or not a 2-letter code", () => {
    expect(lang("")).toBe("en");
    expect(lang("language=french")).toBe("en");
    expect(lang("language=f")).toBe("en");
  });
});
