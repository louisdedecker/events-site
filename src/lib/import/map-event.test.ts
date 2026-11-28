import { describe, expect, it } from "vitest";
import type { Event } from "@/types/events-entities";
import { invalidReason, knownCategories, mapEvent, toTimestamp } from "./map-event";

const NOW = new Date("2026-11-28T10:00:00Z");

const concert: Event = {
  id: "ab:lorde",
  category: "concert",
  title: "Lorde",
  url: "https://example.com/lorde",
  location: { venue: "AB", city: "Brussels", geo: { lat: 50.8, lng: 4.3 } },
  sessions: [
    { start: "2027-03-11T20:00:00+01:00", date: "2027-03-11", time: "20:00", status: "available" },
    { start: "2027-03-10T20:00:00+01:00", date: "2027-03-10", time: "20:00", status: "sold_out" },
  ],
};

describe("toTimestamp", () => {
  it("parses a date-time with offset, and returns null for a plain date or garbage", () => {
    expect(toTimestamp("2027-03-10T20:00:00+01:00")?.toISOString()).toBe("2027-03-10T19:00:00.000Z");
    expect(toTimestamp("2027-03-10")).toBeNull();
    expect(toTimestamp(undefined)).toBeNull();
    expect(toTimestamp("not a date")).toBeNull();
  });
});

describe("mapEvent", () => {
  it("splits an event into event / translation / sessions rows", () => {
    const row = mapEvent(concert, "ab", "en", NOW);
    expect(row.event).toMatchObject({ id: "ab:lorde", venueCode: "ab", city: "Brussels", lat: 50.8, lng: 4.3, lastSeenAt: NOW });
    expect(row.translation).toMatchObject({ eventId: "ab:lorde", language: "en", title: "Lorde" });
    expect(row.sessions.map((s) => s.position)).toEqual([0, 1]);
  });

  it("firstStart = earliest session start, lastDate = latest day, whatever the session order", () => {
    const row = mapEvent(concert, "ab", "en", NOW);
    expect(row.event.firstStart?.toISOString()).toBe("2027-03-10T19:00:00.000Z");
    expect(row.event.lastDate).toBe("2027-03-11");
  });

  it("date-only start → startAt null, firstStart null", () => {
    const e: Event = { ...concert, sessions: [{ start: "2027-02-01", date: "2027-02-01", status: "available" }] };
    const row = mapEvent(e, "ab", "en", NOW);
    expect(row.sessions[0].startAt).toBeNull();
    expect(row.sessions[0].startRaw).toBe("2027-02-01");
    expect(row.event.firstStart).toBeNull();
  });

  it("exhibition: lastDate comes from `end`, endDate is the day part of `end`", () => {
    const expo: Event = {
      ...concert,
      category: "exhibition",
      sessions: [{ start: "2027-01-15", end: "2027-04-30", date: "2027-01-15", status: "free" }],
    };
    const row = mapEvent(expo, "trix", "nl", NOW);
    expect(row.event.lastDate).toBe("2027-04-30");
    expect(row.sessions[0]).toMatchObject({ endRaw: "2027-04-30", endDate: "2027-04-30", endAt: null });
  });

  it("missing optional fields become null (unknown = NULL in the database)", () => {
    const row = mapEvent({ ...concert, location: { venue: "AB", city: "Brussels" } }, "ab", "en", NOW);
    expect(row.event).toMatchObject({ address: null, lat: null, lng: null, image: null, thumbnail: null, details: null });
    expect(row.translation).toMatchObject({ subtitle: null, description: null, tags: null });
    expect(row.sessions[0]).toMatchObject({ doors: null, room: null, prices: null, participants: null, ticketUrl: null });
  });
});

describe("invalidReason", () => {
  it("accepts a valid event", () => {
    expect(invalidReason(concert)).toBeNull();
  });

  it("rejects what the database would refuse", () => {
    expect(invalidReason({ ...concert, category: "opera" as never })).toMatch(/unknown category/);
    expect(invalidReason({ ...concert, sessions: [] as never })).toBe("no sessions");
    expect(invalidReason({ ...concert, title: "" })).toBe("missing title");
    expect(invalidReason({ ...concert, location: undefined as never })).toBe("missing location");
    expect(
      invalidReason({ ...concert, sessions: [{ start: "2027-01-01", date: "2027-01-01", status: "maybe" as never }] }),
    ).toMatch(/unknown session status/);
  });
});

describe("knownCategories", () => {
  it("keeps the values of the event_category enum and drops the others (the database would refuse them)", () => {
    expect(knownCategories(["concert", "opera", "exhibition"])).toEqual(["concert", "exhibition"]);
    expect(knownCategories(undefined)).toEqual([]);
  });
});
