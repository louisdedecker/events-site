import { describe, expect, it } from "vitest";
import { parseCategory, parseDate, parseLanguage, parseSearch, parseShow, parseSort, parseTag, parseWhen, sanitize } from "./params";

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

describe("parseWhen (task 021)", () => {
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

describe("parseDate", () => {
  const date = (qs: string) => parseDate(new URLSearchParams(qs), "from");

  it("accepts a real YYYY-MM-DD day", () => {
    expect(date("from=2026-12-24")).toBe("2026-12-24");
    expect(date("from=2028-02-29")).toBe("2028-02-29");
  });

  it("ignores other formats and days that don't exist", () => {
    expect(date("")).toBeUndefined();
    expect(date("from=24-12-2026")).toBeUndefined();
    expect(date("from=2026-12-24T20:00")).toBeUndefined();
    expect(date("from=2026-02-30")).toBeUndefined();
    expect(date("from=2026-13-01")).toBeUndefined();
  });
});

describe("parseShow (task 028)", () => {
  const show = (qs: string) => parseShow(new URLSearchParams(qs));

  it("reads the show values, case-insensitive", () => {
    expect(show("show=seen")).toBe("seen");
    expect(show("show=LIKED")).toBe("liked");
    expect(show("show=interested")).toBe("interested");
  });

  it("defaults to all for a missing or unknown value", () => {
    expect(show("")).toBe("all");
    expect(show("show=everything")).toBe("all");
    expect(show("show=new")).toBe("new");
  });

  it("an old ?show=your-artists link shows all the events (feature 004, M11)", () => {
    expect(show("show=your-artists")).toBe("all");
  });
});

describe("parseSort (feature 004, M19)", () => {
  const sort = (qs: string) => parseSort(new URLSearchParams(qs));

  it("reads date, case-insensitive; a missing or unknown value is for-you", () => {
    expect(sort("sort=date")).toBe("date");
    expect(sort("sort=DATE")).toBe("date");
    expect(sort("")).toBe("for-you");
    expect(sort("sort=price")).toBe("for-you");
  });
});

describe("parseTag", () => {
  const tag = (qs: string) => parseTag(new URLSearchParams(qs));

  it("trims, keeps the case, returns undefined when empty, cuts at 50 characters", () => {
    expect(tag("tag=%20Hip%20Hop%20")).toBe("Hip Hop");
    expect(tag("tag=")).toBeUndefined();
    expect(tag("")).toBeUndefined();
    expect(tag(`tag=${"a".repeat(60)}`)).toHaveLength(50);
  });
});
