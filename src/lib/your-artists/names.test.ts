import { describe, expect, it } from "vitest";
import { artistMatchKey, cleanArtistName, parseArtistNames } from "./names";

describe("cleanArtistName", () => {
  it("lower case, no accents, single spaces", () => {
    expect(cleanArtistName("  ANGÈLE \u00a0")).toBe("angele");
    expect(cleanArtistName("Hubert  Félix\tThiéfaine")).toBe("hubert felix thiefaine");
    expect(cleanArtistName("Ange\u0300le")).toBe("angele"); // the accent as a separate character (macOS)
    expect(cleanArtistName("방탄소년단")).toBe("방탄소년단");
  });
});

describe("parseArtistNames", () => {
  it("one per line; empty lines and doubles left out", () => {
    expect(parseArtistNames("Korn\r\n\r\n  Angèle\nKORN\nangele\n")).toEqual(["korn", "angele"]);
  });
  it("one line: split on commas and semicolons", () => {
    expect(parseArtistNames("Korn, Angèle; Moby,")).toEqual(["korn", "angele", "moby"]);
  });
  it("several lines: a comma belongs to the name", () => {
    expect(parseArtistNames("Tyler, The Creator\nEarth, Wind & Fire,")).toEqual(["tyler, the creator", "earth, wind & fire"]);
  });
  it("bullets, numbers and table rows", () => {
    expect(parseArtistNames("1. Korn\n- Moby\n• Air\n4\tM83\t12 plays\n311")).toEqual(["korn", "moby", "air", "m83", "311"]);
  });
  it("nothing usable: empty", () => {
    expect(parseArtistNames(" \n , ")).toEqual([]);
    expect(parseArtistNames("x".repeat(201))).toEqual([]);
  });
});

describe("artistMatchKey", () => {
  it("ignores 'the', punctuation and look-alike letters", () => {
    expect(artistMatchKey("The Black Keys")).toBe(artistMatchKey("black keys"));
    expect(artistMatchKey("AC/DC")).toBe(artistMatchKey("acdc"));
    expect(artistMatchKey("KoЯn")).toBe(artistMatchKey("korn"));
  });
  it("names without latin letters stay different", () => {
    expect(artistMatchKey("!!!")).toBe("!!!");
    expect(artistMatchKey("방탄소년단")).not.toBe(artistMatchKey("뉴진스"));
    expect(artistMatchKey("Яна")).not.toBe(artistMatchKey("R"));
  });
});
