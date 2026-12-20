import { describe, expect, it } from "vitest";
import type { Event } from "@/types/events-entities";
import { filterByShow, SHOW_OPTIONS } from "./filter-by-show";
import type { UserMarks } from "./types";

const make = (id: string, artists: string[] = []) =>
  ({
    id,
    sessions: [
      { start: "2026-12-01", date: "2026-12-01", status: "available", participants: artists.map((name) => ({ name })) },
    ],
  }) as Event;

const events = [make("a", ["Lorde"]), make("b", ["Pierre de Maere"]), make("c"), make("d", ["Support", "Angèle"])];
const marks: UserMarks = {
  events: { a: { seen: true, interested: false }, b: { seen: true, interested: true }, c: { seen: false, interested: true } },
  artists: { lorde: "like", pierredemaere: "dislike", angele: "like", blackkeys: "dislike" },
};
const ids = (show: Parameters<typeof filterByShow>[1]) => filterByShow(events, show, marks).map((e) => e.id);

describe("filterByShow (decision 5)", () => {
  it("new: every event not marked seen (interested alone doesn't hide it)", () => {
    expect(ids("new")).toEqual(["c", "d"]);
  });

  it("all: every event", () => {
    expect(ids("all")).toEqual(["a", "b", "c", "d"]);
  });

  it("seen / interested: the marked events", () => {
    expect(ids("seen")).toEqual(["a", "b"]);
    expect(ids("interested")).toEqual(["b", "c"]);
  });

  it("liked / disliked: any participant with that reaction, name matched ignoring case", () => {
    expect(ids("liked")).toEqual(["a", "d"]);
    const upper = filterByShow([make("e", ["PIERRE DE MAERE"])], "disliked", marks);
    expect(upper.map((e) => e.id)).toEqual(["e"]);
  });

  it("liked / disliked: accents, punctuation and a leading 'The' ignored, whole names only", () => {
    const some = [make("e", ["THE BLACK KEYS"]), make("f", ["Black Keys Tribute"]), make("g", ["Angele"])];
    expect(filterByShow(some, "liked", marks).map((e) => e.id)).toEqual(["g"]);
    expect(filterByShow(some, "disliked", marks).map((e) => e.id)).toEqual(["e"]);
  });

  it("six options, without the old your-artists (feature 004, M11)", () => {
    expect(SHOW_OPTIONS).toEqual(["all", "new", "seen", "interested", "liked", "disliked"]);
  });

  it("with no marks: new = every event, the others are empty", () => {
    const none: UserMarks = { events: {}, artists: {} };
    expect(filterByShow(events, "new", none)).toHaveLength(4);
    expect(filterByShow(events, "liked", none)).toEqual([]);
    expect(filterByShow(events, "disliked", none)).toEqual([]);
  });
});
