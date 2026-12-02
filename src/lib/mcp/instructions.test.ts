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

  it("without venues (database down): the general text, no empty list", () => {
    const text = buildInstructions([]);
    expect(text).toContain("bel-events");
    expect(text).not.toContain("Venues:");
  });
});
