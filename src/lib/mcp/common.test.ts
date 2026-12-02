import { describe, expect, it } from "vitest";
import { resolveVenue } from "./common";

const VENUES = [
  { code: "afas-dome", name: "AFAS Dome" },
  { code: "ab", name: "Ancienne Belgique" },
  { code: "cirque-royal", name: "Cirque Royal" },
  { code: "lotto-arena", name: "Lotto Arena" },
  { code: "om-liege", name: "OM" },
  { code: "reflektor-liege", name: "Reflektor" },
];
const resolve = (input: string) => resolveVenue(input, VENUES);

describe("resolveVenue", () => {
  it("finds a venue by its code or its full name, in any case, with or without accents", () => {
    expect(resolve("ab")).toBe("ab");
    expect(resolve(" AB ")).toBe("ab");
    expect(resolve("om-liege")).toBe("om-liege");
    expect(resolve("Ancienne Belgique")).toBe("ab");
    expect(resolve("ancienne belgique")).toBe("ab");
    expect(resolve("Réflektor")).toBe("reflektor-liege");
    expect(resolve("ancienne-belgique")).toBe("ab"); // a code the model guessed
  });

  it("finds a venue by a part of its name, or with words around it", () => {
    expect(resolve("the AB")).toBe("ab");
    expect(resolve("OM Liège")).toBe("om-liege");
    expect(resolve("Lotto")).toBe("lotto-arena");
  });

  it("compares whole words: the 'om' in 'De Roma' is not the venue OM", () => {
    expect(resolve("De Roma")).toBeUndefined();
  });

  it("returns undefined when nothing matches, or more than one venue does", () => {
    expect(resolve("Vooruit")).toBeUndefined();
    expect(resolve("")).toBeUndefined();
    expect(resolve("?!")).toBeUndefined();
    expect(resolveVenue("arena", [...VENUES, { code: "x", name: "X Arena" }])).toBeUndefined();
  });
});
