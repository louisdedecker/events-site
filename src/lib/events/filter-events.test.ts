import { describe, expect, it } from "vitest";
import type { Event } from "@/types/events-entities";
import { filterEvents, fold } from "./filter-events";

// Minimal events: only the fields filterEvents looks at matter.
const make = (id: string, category: Event["category"], title: string, extra: Partial<Event> = {}) =>
  ({
    id,
    category,
    title,
    url: `https://example.com/${id}`,
    location: { venue: "Venue", city: "Brussels" },
    sessions: [{ start: "2026-12-01", date: "2026-12-01", status: "available" }],
    ...extra,
  }) as Event;

const events = [
  make("a", "concert", "Björk", { tags: ["Electronic"] }),
  make("b", "theatre", "Le Théâtre des Rêves", { description: "Une pièce à Bruxelles" }),
  make("c", "concert", "Jazz Night", { subtitle: "Brussels Big Band" }),
];
const ids = (list: Event[]) => list.map((e) => e.id);

describe("fold", () => {
  it("lowercases and removes accents", () => {
    expect(fold("Théâtre")).toBe("theatre");
    expect(fold("BJÖRK")).toBe("bjork");
  });
});

describe("filterEvents", () => {
  it("no filters → same array", () => {
    expect(filterEvents(events, {})).toBe(events);
  });

  it("filters on category", () => {
    expect(ids(filterEvents(events, { category: "concert" }))).toEqual(["a", "c"]);
  });

  it("search ignores case and accents", () => {
    expect(ids(filterEvents(events, { q: "theatre" }))).toEqual(["b"]);
    expect(ids(filterEvents(events, { q: "bjork" }))).toEqual(["a"]);
  });

  it("searches subtitle, description and tags too", () => {
    expect(ids(filterEvents(events, { q: "electronic" }))).toEqual(["a"]);
    expect(ids(filterEvents(events, { q: "bruxelles" }))).toEqual(["b"]);
  });

  it("searches the artists, the venue and the city", () => {
    const more = [
      make("d", "concert", "Spring Tour", {
        location: { venue: "Trix", city: "Antwerpen" },
        sessions: [{ start: "2026-12-01", date: "2026-12-01", status: "available", participants: [{ name: "Lorde" }] }],
      }),
      ...events,
    ];
    expect(ids(filterEvents(more, { q: "lorde" }))).toEqual(["d"]);
    expect(ids(filterEvents(more, { q: "trix" }))).toEqual(["d"]);
    expect(ids(filterEvents(more, { q: "antwerpen" }))).toEqual(["d"]);
  });

  it("leaves the description out when inDescription is false (the website)", () => {
    expect(ids(filterEvents(events, { q: "bruxelles", inDescription: false }))).toEqual([]);
    expect(ids(filterEvents(events, { q: "electronic", inDescription: false }))).toEqual(["a"]);
  });

  it("keeps only the events with the tag, ignoring case and accents (tag)", () => {
    const tagged = [...events, make("d", "concert", "Électro", { tags: ["Électronique"] })];
    expect(ids(filterEvents(tagged, { tag: "electronic" }))).toEqual(["a"]);
    expect(ids(filterEvents(tagged, { tag: "ELECTRONIQUE" }))).toEqual(["d"]);
    expect(ids(filterEvents(tagged, { tag: "Electro" }))).toEqual([]); // the whole tag, not a part of it
  });

  it("every word must appear, in any order", () => {
    expect(ids(filterEvents(events, { q: "band jazz" }))).toEqual(["c"]);
    expect(ids(filterEvents(events, { q: "jazz bjork" }))).toEqual([]);
  });

  it("combines category and search", () => {
    expect(ids(filterEvents(events, { category: "theatre", q: "jazz" }))).toEqual([]);
  });
});

describe("filterEvents with when (task 021)", () => {
  const dated = [
    make("now", "concert", "Tonight", { sessions: [{ start: "2026-11-29", date: "2026-11-29", status: "available" }] }),
    make("later", "concert", "Next month", { sessions: [{ start: "2026-12-15", date: "2026-12-15", status: "available" }] }),
  ];

  it("keeps the events in this week / this month", () => {
    expect(ids(filterEvents(dated, { when: "week", today: "2026-11-25" }))).toEqual(["now"]);
    expect(ids(filterEvents(dated, { when: "month", today: "2026-12-01" }))).toEqual(["later"]);
  });

  it("combines with category", () => {
    expect(ids(filterEvents(dated, { when: "week", category: "theatre", today: "2026-11-25" }))).toEqual([]);
  });
});

describe("filterEvents with upcoming (task 022)", () => {
  const dated = [
    make("past", "concert", "Yesterday", { sessions: [{ start: "2026-11-28", date: "2026-11-28", status: "available" }] }),
    make("today", "concert", "Today", { sessions: [{ start: "2026-11-29", date: "2026-11-29", status: "available" }] }),
    make("expo", "exhibition", "Still running", {
      sessions: [{ start: "2026-10-01", end: "2027-01-10", date: "2026-10-01", status: "available" }],
    }),
  ];

  it("hides events whose dates are all before today, keeps today and running exhibitions", () => {
    expect(ids(filterEvents(dated, { upcoming: true, today: "2026-11-29" }))).toEqual(["today", "expo"]);
  });
});

describe("filterEvents with from / to", () => {
  const dated = [
    make("nov", "concert", "November", { sessions: [{ start: "2026-11-29", date: "2026-11-29", status: "available" }] }),
    make("dec", "concert", "December", { sessions: [{ start: "2026-12-15", date: "2026-12-15", status: "available" }] }),
    make("expo", "exhibition", "Long run", {
      sessions: [{ start: "2026-10-01", end: "2027-01-10", date: "2026-10-01", status: "available" }],
    }),
  ];

  it("keeps sessions between from and to, both included; running exhibitions match", () => {
    expect(ids(filterEvents(dated, { from: "2026-12-01", to: "2026-12-15" }))).toEqual(["dec", "expo"]);
    expect(ids(filterEvents(dated, { from: "2026-11-29", to: "2026-11-29" }))).toEqual(["nov", "expo"]);
  });

  it("one side only = open on the other side", () => {
    expect(ids(filterEvents(dated, { from: "2026-12-01" }))).toEqual(["dec", "expo"]);
    expect(ids(filterEvents(dated, { to: "2026-11-30" }))).toEqual(["nov", "expo"]);
  });

  it("replaces when; from after to gives nothing", () => {
    expect(ids(filterEvents(dated, { when: "week", today: "2026-11-25", from: "2026-12-15" }))).toEqual(["dec", "expo"]);
    expect(ids(filterEvents(dated, { from: "2026-12-31", to: "2026-12-01" }))).toEqual([]);
  });
});
