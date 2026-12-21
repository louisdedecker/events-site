import { describe, expect, it } from "vitest";
import { dropLeavingErrors } from "./fields";

describe("dropLeavingErrors: a choice switched after an error (feature 008, §Limits)", () => {
  const venueErrors = { venueName: "venueNameRequired", venueWebsite: "websiteInvalid", email: "emailInvalid" } as const;

  it("same choice: every error stays", () => {
    expect(dropLeavingErrors(venueErrors, "venue", "venue")).toEqual(venueErrors);
  });

  it("venue → bug: the venue fields' errors go, the e-mail's stays", () => {
    expect(dropLeavingErrors(venueErrors, "venue", "bug")).toEqual({ email: "emailInvalid" });
  });

  it("bug → other: the message field changes, its error goes", () => {
    expect(dropLeavingErrors({ message: "messageRequired", email: "emailInvalid" }, "bug", "other")).toEqual({
      email: "emailInvalid",
    });
  });

  it("other → venue: the message error goes (optional for a venue)", () => {
    expect(dropLeavingErrors({ message: "messageRequired" }, "other", "venue")).toEqual({});
  });

  it("doesn't change the errors it gets", () => {
    const errors = { message: "tooLong" } as const;
    dropLeavingErrors(errors, "bug", "venue");
    expect(errors).toEqual({ message: "tooLong" });
  });
});
