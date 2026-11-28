import { describe, expect, it } from "vitest";
import { type EventRow, type SessionRow, toApiEvent, toApiSession } from "./to-api-event";

const eventRow: EventRow = {
  id: "ab:lorde",
  venueCode: "ab",
  category: "concert",
  locationVenue: "Ancienne Belgique",
  city: "Brussels",
  address: null,
  lat: null,
  lng: null,
  image: null,
  thumbnail: "https://example.com/t.jpg",
  performanceLanguage: null,
  details: null,
  firstStart: new Date("2027-03-10T19:00:00Z"),
  lastDate: "2027-03-10",
  firstSeenAt: new Date(),
  lastSeenAt: new Date(),
};

const sessionRow: SessionRow = {
  id: 1,
  eventId: "ab:lorde",
  position: 0,
  startRaw: "2027-03-10T20:00:00+01:00",
  startAt: new Date("2027-03-10T19:00:00Z"),
  date: "2027-03-10",
  endRaw: null,
  endAt: null,
  endDate: null,
  time: "20:00:00",
  doors: "19:00:00",
  room: null,
  status: "sold_out",
  ticketUrl: null,
  prices: null,
  attributes: null,
  participants: [{ name: "Lorde", role: "headliner" }],
};

const text = { title: "Lorde", subtitle: null, description: null, url: "https://example.com/lorde", tags: null };

describe("toApiSession", () => {
  it("returns the raw start (with its offset), HH:MM times, and leaves NULL columns out", () => {
    expect(toApiSession(sessionRow)).toEqual({
      start: "2027-03-10T20:00:00+01:00",
      date: "2027-03-10",
      time: "20:00",
      doors: "19:00",
      status: "sold_out",
      participants: [{ name: "Lorde", role: "headliner" }],
    });
  });
});

describe("toApiEvent", () => {
  it("rebuilds the scraper's Event shape, without null keys", () => {
    const e = toApiEvent(eventRow, text, [sessionRow]);
    expect(e).toEqual({
      id: "ab:lorde",
      category: "concert",
      title: "Lorde",
      url: "https://example.com/lorde",
      thumbnail: "https://example.com/t.jpg",
      location: { venue: "Ancienne Belgique", city: "Brussels" },
      sessions: [toApiSession(sessionRow)],
    });
    expect(JSON.stringify(e)).not.toContain("null");
  });

  it("adds geo only when both lat and lng are known", () => {
    expect(toApiEvent({ ...eventRow, lat: 50.8, lng: 4.3 }, text, []).location.geo).toEqual({ lat: 50.8, lng: 4.3 });
    expect(toApiEvent({ ...eventRow, lat: 50.8, lng: null }, text, []).location.geo).toBeUndefined();
  });
});
