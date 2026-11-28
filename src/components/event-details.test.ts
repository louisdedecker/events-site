import { describe, expect, it } from "vitest";
import type { Event, Session } from "@/types/events-entities";
import { detailRows, formatDuration, formatPrices, statusLabel } from "./event-details";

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
