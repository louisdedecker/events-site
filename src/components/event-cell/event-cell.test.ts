// What the shared parts draw for an event, without a browser: rendered to HTML, as the site's server does.
import { NextIntlClientProvider } from "next-intl";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CellEvent } from "@/lib/events/cell-event";
import en from "../../../translations/en.json";
import fr from "../../../translations/fr.json";
import { EventCell, type EventCellProps } from "./event-cell";
import { HeartLook, SeenCornerLook, ThumbsLook } from "./mark-looks";
import { Songs, type SongsState } from "./songs";
import { StepBar } from "./step-bar";

const event: CellEvent = {
  id: "ab:1",
  title: "Korn + support",
  category: "concert",
  url: "https://example.be/korn",
  image: "https://example.be/korn.jpg",
  venue: "Ancienne Belgique",
  city: "Brussels",
  date: "2027-01-15",
  time: "19:00",
  moreDates: 0,
  soldOut: false,
  price: 28,
  tags: ["Metal", "Rock", "Nu Metal"],
  artist: "Korn",
};

function html(node: ReactNode, locale: "en" | "fr" = "en") {
  const props = { locale, messages: { en, fr }[locale], timeZone: "Europe/Brussels", children: node };
  return renderToStaticMarkup(createElement(NextIntlClientProvider, props));
}
const cell = (over: Partial<CellEvent> = {}, props: Partial<EventCellProps> = {}, language: "en" | "fr" = "en") =>
  html(createElement(EventCell, { event: { ...event, ...over }, language, ...props }), language);
/** The text only, as a visitor reads it. */
const text = (markup: string) => markup.replace(/<[^>]+>/g, "");
const nothing = () => {};

describe("EventCell", () => {
  it("shows the date, the category and the price", () => {
    expect(text(cell())).toContain("Fri, 15 Jan 19:00 · Concert · €28");
  });

  it("follows the language", () => {
    expect(text(cell({ soldOut: true, price: undefined }, {}, "fr"))).toContain(fr.card.soldOut);
  });

  it("sold out: the label instead of a price, also said by the event link", () => {
    const markup = cell({ soldOut: true, price: undefined });
    expect(text(markup)).toContain("Concert · Sold out");
    expect(text(markup)).not.toContain("€");
    expect(markup).toContain('aria-label="Korn + support on the organiser&#x27;s site · Sold out"');
  });

  it("more dates: how many", () => {
    expect(text(cell({ moreDates: 2 }))).toContain("19:00 (+2 dates) ·");
    expect(text(cell())).not.toContain("date");
  });

  it("no time: the date alone", () => {
    expect(text(cell({ time: undefined }))).toContain("15 Jan · Concert");
  });

  it("no image: an empty box, no <img>", () => {
    expect(cell()).toContain('src="https://example.be/korn.jpg"');
    expect(cell({ image: undefined })).not.toContain("<img");
  });

  it("no artist: no thumbs, the tags stay; no artist and no tags: no line at all", () => {
    const thumbs = (artist: string) => `thumbs of ${artist}`;
    expect(text(cell({}, { thumbs }))).toContain("thumbs of Korn");
    const without = text(cell({ artist: undefined }, { thumbs }));
    expect(without).not.toContain("thumbs of");
    expect(without).toContain("Metal");
    expect(cell({ artist: undefined, tags: [] })).not.toContain("<ul");
  });

  it("the first 2 tags in a list, every tag in the preview; plain text unless the caller draws them", () => {
    expect(text(cell())).not.toContain("Nu Metal");
    expect(text(cell({}, { inPreview: true }))).toContain("Nu Metal");
    expect(cell().match(/<a /g)).toHaveLength(1); // the event link only
    expect(text(cell({}, { tag: (tag) => `#${tag}` }))).toContain("#Metal#Rock");
  });

  it("the YouTube and Spotify searches in the preview only, for the title when there is no artist", () => {
    expect(cell()).not.toContain("youtube.com");
    expect(cell({}, { inPreview: true })).toContain("search/Korn");
    expect(cell({ artist: undefined }, { inPreview: true })).toContain("search/Korn%20%2B%20support");
  });

  it("without an account in the chat: no mark buttons", () => {
    expect(cell()).not.toContain("<button");
  });

  it("puts the caller's data attributes on the links", () => {
    expect(cell({}, { linkData: { event: { "data-track": "event-link" } } })).toContain('data-track="event-link"');
    expect(cell({}, { inPreview: true })).not.toContain("data-track");
  });
});

describe("mark looks", () => {
  it("say whether they are on", () => {
    const on = (markup: string) => (markup.match(/aria-pressed="true"/g) ?? []).length;
    for (const value of [true, false]) {
      expect(on(html(createElement(SeenCornerLook, { title: "Korn", seen: value, onToggle: nothing })))).toBe(+value);
      expect(on(html(createElement(HeartLook, { title: "Korn", interested: value, onToggle: nothing })))).toBe(+value);
    }
    const thumbs = (reaction: "like" | "dislike" | null) =>
      html(createElement(ThumbsLook, { name: "Korn", reaction, onTap: nothing }));
    expect(thumbs("like")).toMatch(/aria-pressed="true"[^>]*aria-label="Like Korn"/);
    expect(thumbs("dislike")).toMatch(/aria-pressed="true"[^>]*aria-label="Dislike Korn"/);
    expect(on(thumbs(null))).toBe(0);
  });
});

describe("Songs", () => {
  const youtubeSearchUrl = "https://www.youtube.com/results?search_query=Korn";
  const songs = (state: SongsState, autoPlay = false) => html(createElement(Songs, { artist: "Korn", state, autoPlay }));
  const deezer: SongsState = {
    status: "ready",
    audio: { source: "deezer", artist: "Korn", deezerArtistId: 1, widgetUrl: "https://widget.deezer.com/w", youtubeSearchUrl },
  };
  const song = { title: "Blind", album: "Korn", previewUrl: "https://a/1.m4a", appleMusicUrl: "https://a/1", artwork: "https://a/1.jpg" };
  const itunes: SongsState = { status: "ready", audio: { source: "itunes", artist: "Korn", songs: [song], youtubeSearchUrl } };

  it("plays by itself only when asked to", () => {
    expect(songs(deezer)).toContain('src="https://widget.deezer.com/w"');
    expect(songs(deezer, true)).toContain('src="https://widget.deezer.com/w?autoplay=1"');
    expect(songs(itunes)).not.toContain("autoPlay");
    expect(songs(itunes, true)).toContain("autoPlay");
  });

  it("loading, failed, nothing found", () => {
    expect(text(songs({ status: "loading" }))).toBe("Loading previews…");
    expect(songs({ status: "error" })).toContain("youtube.com");
    expect(songs({ status: "ready", audio: { source: "youtube", artist: "Korn", youtubeSearchUrl } })).toContain(youtubeSearchUrl);
  });
});

describe("StepBar", () => {
  it("has no arrow where there is nothing further", () => {
    const bar = (hasPrev: boolean, hasNext: boolean) =>
      html(createElement(StepBar, { hasPrev, hasNext, disabled: false, onStep: nothing, progress: 0.5 }));
    expect(bar(true, true).match(/<button/g)).toHaveLength(2);
    expect(bar(false, true)).not.toContain("Previous event");
    expect(bar(true, false)).not.toContain("Next event");
  });
});
