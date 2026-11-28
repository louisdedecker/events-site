import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import type { Event, Session } from "@/types/events-entities";
import en from "../../translations/en.json";
import { detailRows, formatDuration, formatPrices, headerDate, statusLabel, type Translate } from "./event-details";

// the real English strings (task 019), the same `t` the component gets from useTranslations("details")
const translate = createTranslator({ locale: "en", messages: en, namespace: "details" });
// createTranslator's types know every key and its {placeholders}; the helpers take a plain (key, values) function
const t: Translate = (key, values) => translate(key as never, values as never);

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
    expect(statusLabel("sold_out", t)).toBe("Sold out");
    expect(statusLabel("unknown", t)).toBe("");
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
    expect(detailRows(event, t)).toEqual([
      ["Director", "A, B"],
      ["Duration", "1h35"],
      ["Language", "fr"],
    ]);
  });

  it("is empty for a concert without language", () => {
    expect(detailRows({ ...base, category: "concert" } as Event, t)).toEqual([]);
  });
});

describe("headerDate", () => {
  const s = (date: string, time?: string): Session => ({ start: date, date, time, status: "available" });

  it("one session: full date and time", () => {
    expect(headerDate([s("2026-11-28", "20:00")], "en", t)).toBe("Saturday, 28 November 2026 · 20:00");
    expect(headerDate([s("2026-11-28")], "en", t)).toBe("Saturday, 28 November 2026");
  });

  it("several sessions: first – last day and the number of dates (unsorted input)", () => {
    // Intl puts thin spaces (U+2009) around the "–": compare with plain spaces
    expect(headerDate([s("2026-12-03"), s("2026-11-28"), s("2026-11-30")], "en", t).replace(/\s/g, " ")).toBe(
      "28 November – 3 December 2026 · 3 dates",
    );
  });

  it("several sessions on the same day: that day and the number of dates", () => {
    expect(headerDate([s("2026-11-28", "14:00"), s("2026-11-28", "20:00")], "en", t)).toBe(
      "Saturday, 28 November 2026 · 2 dates",
    );
  });
});
