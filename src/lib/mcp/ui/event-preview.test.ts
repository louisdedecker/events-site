// What the preview in the chat draws, without a browser: rendered to HTML.
import { NextIntlClientProvider } from "next-intl";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "../../../../translations/en.json";
import fr from "../../../../translations/fr.json";
import nl from "../../../../translations/nl.json";
import { EventPreview, type PreviewWalk } from "./event-preview";
import type { CardEvent } from "./cards-store";

const event: CardEvent = {
  id: "ab:1", title: "Korn", category: "concert", url: "https://ab.be/korn", venue: "AB", city: "Brussels",
  date: "2027-01-08", moreDates: 1, soldOut: false, tags: [], artist: "Korn",
  dates: [
    { date: "2027-01-08", time: "20:00", status: "last_tickets", prices: [{ label: "Ticket", amount: 22 }, { label: "Student", amount: 18.5 }], ticketUrl: "https://ab.be/t" },
    { date: "2027-01-09", end: "2027-01-11", status: "sold_out" },
    { date: "2027-01-12", status: "unknown" },
  ],
};
const steps: PreviewWalk = {
  place: 2, total: 8, hasPrev: true, hasNext: true, loading: false, failed: false, onStep: () => {}, onClose: () => {},
};
function html(walk?: PreviewWalk, language: "en" | "fr" | "nl" = "en") {
  const children = createElement(EventPreview, { event, language, cell: "", songs: { status: "loading" }, walk });
  const props = { locale: language, messages: { en, fr, nl }[language], timeZone: "Europe/Brussels", children };
  return renderToStaticMarkup(createElement(NextIntlClientProvider, props));
}
const text = (markup: string) => markup.replace(/<[^>]+>/g, "|").replace(/\|+/g, "|");

describe("EventPreview", () => {
  it("every date with its status, prices and tickets", () => {
    const shown = text(html());
    expect(shown).toContain("|Dates and tickets|Fri, 8 Jan 20:00|last tickets|Ticket €22 · Student €18.50|Tickets|");
    expect(shown).toContain("|Sat, 9 Jan – Mon, 11 Jan|sold out|Tue, 12 Jan|");
    expect(html().match(/<a /g)).toHaveLength(1);
  });

  it("from a list: the number, ✕ and ‹ ›; for one event none of them", () => {
    expect(text(html(steps))).toContain("|Event 2 / 8|");
    expect(html(steps).match(/aria-label="(Close|Previous event|Next event)"/g)).toHaveLength(3);
    expect(html({ ...steps, hasNext: false })).not.toContain("Next event");
    expect(html()).not.toMatch(/Event \d|Close|Next event/);
  });

  it("in French and Dutch", () => {
    expect(text(html(steps, "fr"))).toMatch(/Événement 2 \/ 8.*Dates et billets.*derniers billets.*Billets.*complet/);
    expect(text(html(steps, "nl"))).toMatch(/Evenement 2 \/ 8.*Data en tickets.*laatste tickets.*uitverkocht/);
  });
});
