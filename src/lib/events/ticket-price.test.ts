import { describe, expect, it } from "vitest";
import type { Event, Price } from "@/types/events-entities";
import { ticketPrice } from "./ticket-price";

const withPrices = (...sessions: (Price[] | undefined)[]) =>
  ({ sessions: sessions.map((prices) => ({ start: "2026-12-01", date: "2026-12-01", status: "available", prices })) }) as Event;
const p = (label: string, amount: number): Price => ({ label, amount, currency: "EUR" });

describe("ticketPrice", () => {
  it("is the normal ticket, not the reduced or door prices", () => {
    expect(ticketPrice(withPrices([p("Tickets", 28), p("Student", 23), p("Article 27", 1.25), p("At the door", 30)]))).toBe(28);
    expect(ticketPrice(withPrices([p("Bota'Carte", 41), p("Ticket", 45), p("Day of Show", 48)]))).toBe(45);
  });

  it("is the lowest over the dates", () => {
    expect(ticketPrice(withPrices([p("Ticket", 20)], [p("Ticket", 18.5)]))).toBe(18.5);
  });

  it("is undefined without a normal ticket (VIP packages only, or no prices)", () => {
    expect(ticketPrice(withPrices([p("GOOD REASON VIP PACKAGE (seated)", 324.7)]))).toBeUndefined();
    expect(ticketPrice(withPrices(undefined, []))).toBeUndefined();
  });
});
