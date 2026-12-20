import { describe, expect, it } from "vitest";
import type { Event, Session } from "@/types/events-entities";
import { eventCardData } from "./card-data";

const event = { id: "ab:1", title: "Korn", category: "concert", url: "https://ab.be", location: { venue: "AB", city: "Brussels" } } as Event;
const prices: Session["prices"] = [{ label: "Ticket", amount: 22, currency: "EUR" }];
const ticketUrl = "https://ab.be/tickets";
const session = (over: Partial<Session> = {}): Session => ({ start: "2027-01-08", date: "2027-01-08", status: "available", ...over });
const dates = (...sessions: Session[]) => eventCardData(event, sessions).dates;

describe("the dates of the preview", () => {
  it("every date with its time, status, prices and ticket link", () => {
    expect(dates(session({ time: "20:00", prices, ticketUrl, room: "Main Hall" }), session({ date: "2027-01-09", status: "unknown" }))).toEqual([
      { date: "2027-01-08", time: "20:00", status: "available", prices: [{ label: "Ticket", amount: 22 }], ticketUrl },
      { date: "2027-01-09", status: "unknown" },
    ]);
  });

  it("sold out or cancelled: nothing to buy", () => {
    for (const status of ["sold_out", "cancelled"] as const) {
      expect(dates(session({ status, prices, ticketUrl }))).toEqual([{ date: "2027-01-08", status }]);
    }
  });

  it("the last day, when it is another day", () => {
    expect(dates(session({ end: "2027-03-01" }))[0].end).toBe("2027-03-01");
    expect(dates(session({ end: "2027-01-08T23:00:00+01:00" }))[0]).not.toHaveProperty("end");
  });
});
