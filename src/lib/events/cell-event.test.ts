import { describe, expect, it } from "vitest";
import type { Event, Session } from "@/types/events-entities";
import { previewArtist, toCellEvent } from "./cell-event";

const session = (over: Partial<Session> = {}): Session => ({
  start: "2027-01-15T19:00:00+01:00",
  date: "2027-01-15",
  time: "19:00",
  status: "available",
  ...over,
});

function concert(over: Partial<Event> = {}): Event {
  return {
    id: "ab:1",
    title: "Korn + support",
    category: "concert",
    url: "https://example.be/korn",
    location: { venue: "Ancienne Belgique", city: "Brussels" },
    sessions: [session({ participants: [{ name: "Loathe", role: "support" }, { name: "Korn", role: "headliner" }] })],
    ...over,
  } as Event;
}

describe("toCellEvent: what the event cell needs of an event", () => {
  it("takes the first date, the venue and the headliner", () => {
    expect(toCellEvent(concert())).toMatchObject({
      id: "ab:1",
      date: "2027-01-15",
      time: "19:00",
      moreDates: 0,
      venue: "Ancienne Belgique",
      city: "Brussels",
      artist: "Korn",
      soldOut: false,
      tags: [],
    });
  });

  it("counts the other dates", () => {
    expect(toCellEvent(concert({ sessions: [session(), session(), session()] })).moreDates).toBe(2);
  });

  it("is sold out only when every date is, and then has no price", () => {
    const prices = [{ label: "Tickets", amount: 28, currency: "EUR" as const }];
    const sold = session({ status: "sold_out", prices });
    expect(toCellEvent(concert({ sessions: [sold, session({ prices })] }))).toMatchObject({ soldOut: false, price: 28 });
    const all = toCellEvent(concert({ sessions: [sold, sold] }));
    expect(all.soldOut).toBe(true);
    expect(all.price).toBeUndefined();
  });

  it("prefers the thumbnail to the big image, and has none without both", () => {
    expect(toCellEvent(concert({ thumbnail: "https://t", image: "https://i" })).image).toBe("https://t");
    expect(toCellEvent(concert({ image: "https://i" })).image).toBe("https://i");
    expect(toCellEvent(concert()).image).toBeUndefined();
  });

  it("has no artist for a show without participants; its preview then plays the title", () => {
    const show = toCellEvent(concert({ category: "theatre", title: "Swan Lake", sessions: [session()] }));
    expect(show.artist).toBeUndefined();
    expect(previewArtist(show)).toBe("Swan Lake");
    expect(previewArtist(toCellEvent(concert()))).toBe("Korn");
  });
});
