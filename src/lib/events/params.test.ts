import { describe, expect, it } from "vitest";
import { parseCategory, parseLanguage, parseSearch, parseWhen, sanitize } from "./params";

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

describe("parseCategory", () => {
  const cat = (qs: string) => parseCategory(new URLSearchParams(qs));

  it("accepts the enum values, case-insensitive", () => {
    expect(cat("category=concert")).toBe("concert");
    expect(cat("category=CONCERT")).toBe("concert");
  });

  it("returns undefined for missing, empty or unknown values", () => {
    expect(cat("")).toBeUndefined();
    expect(cat("category=")).toBeUndefined();
    expect(cat("category=nope")).toBeUndefined();
  });
});

describe("parseSearch", () => {
  const search = (qs: string) => parseSearch(new URLSearchParams(qs));

  it("trims, and returns undefined when empty", () => {
    expect(search("q=%20jazz%20")).toBe("jazz");
    expect(search("q=%20%20")).toBeUndefined();
    expect(search("")).toBeUndefined();
  });

  it("cuts long values to 100 characters", () => {
    expect(search(`q=${"a".repeat(500)}`)).toHaveLength(100);
  });
});

describe("parseWhen (task 00021)", () => {
  const when = (qs: string) => parseWhen(new URLSearchParams(qs));

  it("reads today, week or month, case-insensitive", () => {
    expect(when("when=today")).toBe("today");
    expect(when("when=week")).toBe("week");
    expect(when("when=MONTH")).toBe("month");
  });

  it("anything else → undefined (all time)", () => {
    expect(when("")).toBeUndefined();
    expect(when("when=year")).toBeUndefined();
  });
});
