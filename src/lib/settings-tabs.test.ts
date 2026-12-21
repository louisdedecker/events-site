import { describe, expect, it } from "vitest";
import { oldArtistsLink, openTab, SETTINGS_TABS } from "./settings-tabs";

// the old address of the artist lists (feature 004 M12): /profile?artists=… → the Your artists tab (feature 008 M5)
describe("oldArtistsLink", () => {
  it("sends liked and disliked to the Your artists tab, on that list", () => {
    expect(oldArtistsLink("liked")).toBe("/profile/artists?artists=liked");
    expect(oldArtistsLink("disliked")).toBe("/profile/artists?artists=disliked");
  });

  it("takes the first value when the parameter is there twice", () => {
    expect(oldArtistsLink(["disliked", "liked"])).toBe("/profile/artists?artists=disliked");
  });

  it("is null without the parameter or with another value: the Profile tab stays", () => {
    expect(oldArtistsLink(undefined)).toBeNull();
    expect(oldArtistsLink("")).toBeNull();
    expect(oldArtistsLink("like")).toBeNull();
    expect(oldArtistsLink("<script>")).toBeNull();
    expect(oldArtistsLink([])).toBeNull();
  });
});

describe("openTab", () => {
  it("is the tab of the address (without the language)", () => {
    expect(openTab("/profile")).toBe("profile");
    expect(openTab("/profile/artists")).toBe("artists");
    expect(openTab("/profile/ai")).toBe("ai");
  });

  it("ignores a slash at the end", () => {
    expect(openTab("/profile/artists/")).toBe("artists");
  });

  it("is undefined for another address", () => {
    expect(openTab("/profile/xyz")).toBeUndefined();
    expect(openTab("/events")).toBeUndefined();
  });
});

describe("SETTINGS_TABS", () => {
  it("has the three tabs with an address, in the order of the screen", () => {
    expect(SETTINGS_TABS.map((tab) => tab.key)).toEqual(["profile", "artists", "ai"]);
  });
});
