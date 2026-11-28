import { describe, expect, it } from "vitest";
import type { Event, Session } from "@/types/events-entities";
import { detailRows, formatDuration, formatPrices, headerDate, statusLabel } from "./event-details";

const session: Session = { start: "2026-12-01", date: "2026-12-01", status: "available" };
const base = {
  id: "ab:1",
  title: "Film",
  url: "https://example.com",
  location: { venue: "Cinema", city: "Brussels" },
  sessions: [session] as [Session],
};

describe("formatDuration", () => {
  it("shows minutes below an hour, hours + padded minutes above", () => {
    expect(formatDuration(45)).toBe("45 min");
    expect(formatDuration(120)).toBe("2h");
    expect(formatDuration(125)).toBe("2h05");
  });
});

describe("statusLabel", () => {
  it("is readable, and empty for unknown", () => {
    expect(statusLabel("sold_out")).toBe("Sold out");
    expect(statusLabel("unknown")).toBe("");
  });
});

describe("formatPrices", () => {
  it("joins label + amount in euro", () => {
    const text = formatPrices(
      [
        { label: "Presale", amount: 25, currency: "EUR" },
        { label: "Door", amount: 30.5, currency: "EUR" },
      ],
      "en",
    );
    expect(text).toMatch(/^Presale €25\.00 · Door €30\.50$/);
  });
});

describe("detailRows", () => {
  it("keeps only the details that are present", () => {
    const event = { ...base, category: "movie", details: { directors: ["A", "B"], duration: 95 }, language: "fr" } as Event;
    expect(detailRows(event)).toEqual([
      ["Director", "A, B"],
      ["Duration", "1h35"],
      ["Language", "fr"],
    ]);
  });

  it("is empty for a concert without language", () => {
    expect(detailRows({ ...base, category: "concert" } as Event)).toEqual([]);
  });
});

describe("headerDate", () => {
  const s = (date: string, time?: string): Session => ({ start: date, date, time, status: "available" });

  it("one session: full date and time", () => {
    expect(headerDate([s("2026-11-28", "20:00")], "en")).toBe("Saturday, 28 November 2026 · 20:00");
    expect(headerDate([s("2026-11-28")], "en")).toBe("Saturday, 28 November 2026");
  });

  it("several sessions: first – last day and the number of dates (unsorted input)", () => {
    // Intl puts thin spaces (U+2009) around the "–": compare with plain spaces
    expect(headerDate([s("2026-12-03"), s("2026-11-28"), s("2026-11-30")], "en").replace(/\s/g, " ")).toBe(
      "28 November – 3 December 2026 · 3 dates",
    );
  });

  it("several sessions on the same day: that day and the number of dates", () => {
    expect(headerDate([s("2026-11-28", "14:00"), s("2026-11-28", "20:00")], "en")).toBe(
      "Saturday, 28 November 2026 · 2 dates",
    );
  });
});
