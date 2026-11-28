import { describe, expect, it } from "vitest";
import type { Event } from "@/types/events-entities";
import { dateRange, isInRange, todayInBelgium } from "./date-range";

const withSessions = (...sessions: { date: string; end?: string }[]) =>
  ({ sessions: sessions.map((s) => ({ start: s.date, status: "available", ...s })) }) as unknown as Event;

describe("todayInBelgium", () => {
  it("uses Belgian time, not UTC", () => {
    // 23:30 UTC on 28 Nov = 00:30 on 29 Nov in Brussels (UTC+1 in winter)
    expect(todayInBelgium(new Date("2026-11-28T23:30:00Z"))).toBe("2026-11-29");
    expect(todayInBelgium(new Date("2026-11-28T12:00:00Z"))).toBe("2026-11-28");
  });
});

describe("dateRange", () => {
  it("today: just today", () => {
    expect(dateRange("today", "2026-11-25")).toEqual({ from: "2026-11-25", to: "2026-11-25" });
  });

  it("week: today until Sunday", () => {
    expect(dateRange("week", "2026-11-25")).toEqual({ from: "2026-11-25", to: "2026-11-29" }); // Wednesday
    expect(dateRange("week", "2026-11-23")).toEqual({ from: "2026-11-23", to: "2026-11-29" }); // Monday
    expect(dateRange("week", "2026-11-29")).toEqual({ from: "2026-11-29", to: "2026-11-29" }); // Sunday
  });

  it("week: crosses into the next month", () => {
    expect(dateRange("week", "2026-12-30")).toEqual({ from: "2026-12-30", to: "2027-01-03" });
  });

  it("month: today until the last day of the month", () => {
    expect(dateRange("month", "2026-11-29")).toEqual({ from: "2026-11-29", to: "2026-11-30" });
    expect(dateRange("month", "2028-02-10")).toEqual({ from: "2028-02-10", to: "2028-02-29" }); // leap year
  });
});

describe("isInRange", () => {
  const range = { from: "2026-11-25", to: "2026-11-29" };

  it("matches when one session is in the range", () => {
    expect(isInRange(withSessions({ date: "2026-12-10" }, { date: "2026-11-27" }), range)).toBe(true);
  });

  it("includes both ends of the range", () => {
    expect(isInRange(withSessions({ date: "2026-11-25" }), range)).toBe(true);
    expect(isInRange(withSessions({ date: "2026-11-29" }), range)).toBe(true);
  });

  it("rejects sessions before or after", () => {
    expect(isInRange(withSessions({ date: "2026-11-24" }, { date: "2026-11-30" }), range)).toBe(false);
  });

  it("matches a session that started earlier and still runs (exhibition)", () => {
    expect(isInRange(withSessions({ date: "2026-10-01", end: "2027-01-15T18:00:00+01:00" }), range)).toBe(true);
    expect(isInRange(withSessions({ date: "2026-10-01", end: "2026-11-20" }), range)).toBe(false);
  });
});
