import { describe, expect, it } from "vitest";
import { youtubeSearchUrl } from "./event-card";

describe("youtubeSearchUrl", () => {
  it("encodes the title as the search term", () => {
    expect(youtubeSearchUrl("Arctic Monkeys")).toBe("https://www.youtube.com/results?search_query=Arctic%20Monkeys");
    expect(youtubeSearchUrl("Stromae & Angèle?")).toBe(
      "https://www.youtube.com/results?search_query=Stromae%20%26%20Ang%C3%A8le%3F",
    );
  });
});
