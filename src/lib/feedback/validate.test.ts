import { describe, expect, it } from "vitest";
import { validateFeedback } from "./validate";

const errorsOf = (input: Record<string, unknown>) => {
  const r = validateFeedback(input);
  return r.ok ? {} : r.fieldErrors;
};

describe("validateFeedback: required fields per type (M4, M5)", () => {
  it("venue: the venue name alone is enough", () => {
    const r = validateFeedback({ type: "venue", venueName: " Het Depot " });
    expect(r).toEqual({
      ok: true,
      values: { type: "venue", venueName: "Het Depot", venueCity: null, venueWebsite: null, message: null, email: null },
    });
  });

  it("venue: no venue name → venueNameRequired", () => {
    expect(errorsOf({ type: "venue", venueName: "  ", message: "hi" })).toEqual({ venueName: "venueNameRequired" });
  });

  it("bug and other: the message is required", () => {
    expect(errorsOf({ type: "bug" })).toEqual({ message: "messageRequired" });
    expect(errorsOf({ type: "other", message: "   " })).toEqual({ message: "messageRequired" });
    expect(validateFeedback({ type: "bug", message: "The filter is broken" }).ok).toBe(true);
  });

  it("bug and other: the venue fields are ignored (not stored)", () => {
    const r = validateFeedback({ type: "bug", message: "x", venueName: "AB", venueCity: "Brussels", venueWebsite: "nope" });
    expect(r.ok && r.values).toMatchObject({ venueName: null, venueCity: null, venueWebsite: null });
  });

  it("an unknown or missing type is an error", () => {
    expect(errorsOf({ type: "spam", message: "x" })).toEqual({ type: "typeInvalid" });
    expect(errorsOf({ message: "x" })).toEqual({ type: "typeInvalid" });
  });

  it("several errors at once, one per field", () => {
    expect(errorsOf({ type: "venue", venueWebsite: "not a site", email: "nope" })).toEqual({
      venueName: "venueNameRequired",
      venueWebsite: "websiteInvalid",
      email: "emailInvalid",
    });
  });
});

describe("validateFeedback: lengths (§Limits)", () => {
  it("message: 2000 characters at most", () => {
    expect(validateFeedback({ type: "bug", message: "a".repeat(2000) }).ok).toBe(true);
    expect(errorsOf({ type: "bug", message: "a".repeat(2001) })).toEqual({ message: "tooLong" });
  });

  it("venue name 200, city 100, website 500, e-mail 254", () => {
    expect(errorsOf({ type: "venue", venueName: "a".repeat(201) })).toEqual({ venueName: "tooLong" });
    expect(errorsOf({ type: "venue", venueName: "AB", venueCity: "a".repeat(101) })).toEqual({ venueCity: "tooLong" });
    const longSite = `https://${"a".repeat(490)}.be`;
    expect(errorsOf({ type: "venue", venueName: "AB", venueWebsite: longSite })).toEqual({ venueWebsite: "tooLong" });
    const longMail = `${"a".repeat(64)}@${"b".repeat(186)}.com`; // 255 characters
    expect(errorsOf({ type: "bug", message: "x", email: longMail })).toEqual({ email: "tooLong" });
  });
});

describe("validateFeedback: website (M4, §Limits)", () => {
  const site = (venueWebsite: string) => {
    const r = validateFeedback({ type: "venue", venueName: "AB", venueWebsite });
    return r.ok ? r.values.venueWebsite : r.fieldErrors.venueWebsite;
  };

  it("adds https:// when the visitor left it out", () => {
    expect(site("hetdepot.be")).toBe("https://hetdepot.be");
    expect(site(" www.hetdepot.be/agenda ")).toBe("https://www.hetdepot.be/agenda");
  });

  it("keeps http:// and https://", () => {
    expect(site("http://hetdepot.be")).toBe("http://hetdepot.be");
    expect(site("HTTPS://hetdepot.be")).toBe("HTTPS://hetdepot.be");
  });

  it("refuses what doesn't look like a web address", () => {
    expect(site("not a site")).toBe("websiteInvalid");
    expect(site("hetdepot")).toBe("websiteInvalid");
    expect(site("javascript:alert(1)")).toBe("websiteInvalid");
    expect(site("ftp://hetdepot.be")).toBe("websiteInvalid");
  });

  it("empty is fine (optional)", () => {
    expect(site("  ")).toBeNull();
  });
});

describe("validateFeedback: e-mail (M6)", () => {
  it("optional: empty → null", () => {
    const r = validateFeedback({ type: "bug", message: "x", email: " " });
    expect(r.ok && r.values.email).toBeNull();
  });

  it("filled: must be a valid e-mail, trimmed", () => {
    expect(errorsOf({ type: "bug", message: "x", email: "jane@" })).toEqual({ email: "emailInvalid" });
    const r = validateFeedback({ type: "bug", message: "x", email: " jane@example.com " });
    expect(r.ok && r.values.email).toBe("jane@example.com");
  });
});

describe("validateFeedback: other values", () => {
  it("ignores values that are not strings (a FormData field missing, a number…)", () => {
    expect(errorsOf({ type: "bug", message: 42 })).toEqual({ message: "messageRequired" });
  });
});
