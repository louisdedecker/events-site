import { describe, expect, it } from "vitest";
import { eventDetailHref, youtubeSearchUrl } from "./event-card";

describe("youtubeSearchUrl", () => {
  it("encodes the title as the search term", () => {
    expect(youtubeSearchUrl("Arctic Monkeys")).toBe("https://www.youtube.com/results?search_query=Arctic%20Monkeys");
    expect(youtubeSearchUrl("Stromae & Angèle?")).toBe(
      "https://www.youtube.com/results?search_query=Stromae%20%26%20Ang%C3%A8le%3F",
    );
  });
});

describe("eventDetailHref", () => {
  it("encodes the id (it contains a colon); the language is added by the i18n router", () => {
    expect(eventDetailHref("ab:123")).toBe("/events/ab%3A123");
  });
});
