import { describe, expect, it } from "vitest";
import type { Event } from "@/types/events-entities";
import { sortEvents } from "./sort-events";
import { NO_MARKS, type UserMarks } from "./types";

const make = (id: string, artists: string[] = []) =>
  ({ id, sessions: [{ participants: artists.map((name) => ({ name })) }] }) as Event;
const ids = (events: Event[]) => events.map((e) => e.id);

// by date, as getEvents() gives them
const events = [
  make("1-disliked", ["Pierre de Maere"]),
  make("2-other"),
  make("3-liked", ["Support", "Angèle"]),
  make("4-disliked", ["PIERRE DE MAERE"]),
  make("5-interested"),
  make("6-other", ["Somebody"]),
  make("7-liked", ["Angele"]),
];
const marks: UserMarks = {
  events: { "5-interested": { seen: false, interested: true } },
  artists: { angele: "like", pierredemaere: "dislike" },
};
const forYou = ["3-liked", "5-interested", "7-liked", "2-other", "6-other", "1-disliked", "4-disliked"];

describe("sortEvents (feature 004, M18–M20)", () => {
  it("for you: liked or interested, then the others, then disliked, each by date", () => {
    expect(ids(sortEvents(events, "for-you", marks))).toEqual(forYou);
  });

  it("by date: the order doesn't change", () => {
    expect(ids(sortEvents(events, "date", marks))).toEqual(ids(events));
  });

  it("a liked artist or 'interested' wins over a disliked one", () => {
    const list = [make("other"), make("both", ["Pierre de Maere", "Angèle"]), make("heart", ["Pierre de Maere"])];
    const some = { ...marks, events: { heart: { seen: false, interested: true } } };
    expect(ids(sortEvents(list, "for-you", some))).toEqual(["both", "heart", "other"]);
  });

  it("seen doesn't move an event", () => {
    const seen: UserMarks = {
      ...marks,
      events: Object.fromEntries(events.map((e) => [e.id, { seen: true, interested: e.id === "5-interested" }])),
    };
    expect(ids(sortEvents(events, "for-you", seen))).toEqual(forYou);
  });

  it("no marks: by date", () => {
    expect(ids(sortEvents(events, "for-you", NO_MARKS))).toEqual(ids(events));
  });

  it("leaves the list it is given as it is (it comes from the cache)", () => {
    const before = ids(events);
    sortEvents(events, "for-you", marks);
    expect(ids(events)).toEqual(before);
  });
});
