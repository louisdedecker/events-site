import { describe, expect, it } from "vitest";
import { buildInstructions } from "./instructions";

describe("buildInstructions", () => {
  it("lists the venues grouped by city", () => {
    const text = buildInstructions([
      { name: "AFAS Dome", city: "Antwerp" },
      { name: "Botanique", city: "Brussels" },
      { name: "Trix", city: "Antwerp" },
    ]);
    expect(text).toContain("Venues: Antwerp: AFAS Dome, Trix; Brussels: Botanique.");
  });

  it("says what needs an account and what a like is", () => {
    const text = buildInstructions([]);
    expect(text).not.toContain("Read-only");
    for (const word of ["no account", "`show`", "for-you", "mark_event", "react_to_artist", "main artist"]) expect(text).toContain(word);
  });

  it("without venues (database down): the general text, no empty list", () => {
    const text = buildInstructions([]);
    expect(text).toContain("bel-events");
    expect(text).not.toContain("Venues:");
  });
});
