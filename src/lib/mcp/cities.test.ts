import { describe, expect, it } from "vitest";
import { normalizeCity } from "./cities";

describe("normalizeCity", () => {
  it("maps the French, Dutch and German names to one spelling", () => {
    for (const c of ["Brussels", "Bruxelles", "Brussel"]) expect(normalizeCity(c)).toBe("brussels");
    for (const c of ["Antwerp", "Antwerpen", "Anvers"]) expect(normalizeCity(c)).toBe("antwerp");
    for (const c of ["Liège", "liege", "Luik", "Lüttich"]) expect(normalizeCity(c)).toBe("liege");
    for (const c of ["Ghent", "Gent", "Gand"]) expect(normalizeCity(c)).toBe("ghent");
  });

  it("keeps another city as it is (lowercase, no accents, trimmed)", () => {
    expect(normalizeCity(" Namur ")).toBe("namur");
    expect(normalizeCity("constructor")).toBe("constructor"); // not a property of a plain object
  });
});
