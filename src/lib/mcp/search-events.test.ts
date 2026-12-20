// Integration tests: the fixtures in the test database (events in 2027), searched like the MCP tool does.
// `today` is passed in, so "never past events" can be tested with dates in the fixtures.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { importEvents } from "@/lib/import/import-events";
import { resetDatabase } from "../../../test/db";
import { ToolInputError } from "./common";
import { searchEvents, searchEventsInput } from "./search-events";

const ids = (r: { events: { id: string }[] }) => r.events.map((e) => e.id);
/** Arguments as the route gets them: through zod, so language / limit have their defaults. */
const search = (args: Record<string, unknown> = {}, today = "2026-12-01") =>
  searchEvents(searchEventsInput.parse(args), { today });

describe("searchEvents (database)", () => {
  beforeAll(async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await resetDatabase();
    await importEvents({ dir: "test/fixtures/scraped" });
  });
  afterAll(() => vi.restoreAllMocks());

  it("returns every upcoming event, sorted by date, with only the short fields", async () => {
    const r = await search();
    expect(r.total).toBe(4);
    expect(ids(r)).toEqual(["trix:expo-posters", "ab:jazz-night", "ab:lorde", "botanique:two-nights"]);
    const lorde = r.events.find((e) => e.id === "ab:lorde")!;
    expect(Object.keys(lorde).sort()).toEqual([
      "category", "city", "dates", "id", "subtitle", "thumbnail", "title", "url", "venue",
    ]);
    expect(lorde.thumbnail).toBe("https://www.abconcerts.be/img/lorde-small.jpg"); // task 031: the card's image
    expect(lorde.dates).toEqual(["2027-03-10T20:00:00+01:00"]);
    const expo = r.events.find((e) => e.id === "trix:expo-posters")!;
    expect(expo.dates).toEqual(["2027-01-15 → 2027-04-30"]); // an exhibition shows its last day
  });

  it("filters on category, q, venue and from / to, like GET /api/events", async () => {
    expect(ids(await search({ category: "exhibition" }))).toEqual(["trix:expo-posters"]);
    expect(ids(await search({ q: "JAZZ" }))).toEqual(["ab:jazz-night"]);
    expect(ids(await search({ venue: "ab" }))).toEqual(["ab:jazz-night", "ab:lorde"]);
    expect(ids(await search({ venue: " AB " }))).toEqual(["ab:jazz-night", "ab:lorde"]); // normalised
    // March: Lorde, and the exhibition still running
    expect(ids(await search({ from: "2027-03-01", to: "2027-03-31" }))).toEqual(["trix:expo-posters", "ab:lorde"]);
  });

  it("takes the venue's full name as well as its code (task 030)", async () => {
    expect(ids(await search({ venue: "Ancienne Belgique" }))).toEqual(["ab:jazz-night", "ab:lorde"]);
  });

  it("an unknown venue is an error the model can act on: it lists the venues", async () => {
    await expect(search({ venue: "Vooruit" })).rejects.toThrow(ToolInputError);
    await expect(search({ venue: "Vooruit" })).rejects.toThrow(
      "No venue 'Vooruit'. Venues: Ancienne Belgique, Botanique, Trix.",
    );
  });

  it("filters on city, in any language (task 030)", async () => {
    expect(ids(await search({ city: "Antwerpen" }))).toEqual(["trix:expo-posters"]);
    expect(ids(await search({ city: "bruxelles" }))).toEqual(["ab:jazz-night", "ab:lorde", "botanique:two-nights"]);
    expect(ids(await search({ city: "Brussels", q: "jazz" }))).toEqual(["ab:jazz-night"]);
  });

  it("a city without venues: no events, and a hint with the cities we have", async () => {
    expect(await search({ city: "Ghent" })).toEqual({
      total: 0, events: [], cards: [], hint: "No venues in Ghent yet. Cities: Brussels, Antwerp.",
    });
    // a known city where nothing matches: simply nothing, no hint
    expect(await search({ city: "Antwerp", q: "jazz" })).toEqual({ total: 0, events: [], cards: [] });
  });

  it("never returns past events, also with a `from` before today", async () => {
    // 15 Feb 2027: the jazz night (1 Feb) is over, the exhibition (15 Jan → 30 Apr) still runs
    const today = "2027-02-15";
    expect(ids(await search({}, today))).toEqual(["trix:expo-posters", "ab:lorde", "botanique:two-nights"]);
    expect(ids(await search({ from: "2027-01-01", to: "2027-02-28" }, today))).toEqual(["trix:expo-posters"]);
  });

  it("keeps the events of today, and shows only the dates not over yet", async () => {
    // 2 May 2027: two-nights played on 1 May (over) and plays on 2 May (today)
    const r = await search({}, "2027-05-02");
    expect(ids(r)).toEqual(["botanique:two-nights"]);
    expect(r.events[0].dates).toEqual(["2027-05-02T20:30:00+02:00"]);
  });

  it("returns at most `limit` events, `total` counts all of them", async () => {
    const r = await search({ limit: 2 });
    expect(r.total).toBe(4);
    expect(r.events).toHaveLength(2);
  });

  it("`offset` skips events, also with a filter; after the last one: nothing, same total", async () => {
    expect(ids(await search({ limit: 2, offset: 2 }))).toEqual(["ab:lorde", "botanique:two-nights"]);
    const filters = [
      { category: "concert" }, { q: "e" }, { venue: "ab" }, { city: "Brussels" }, { from: "2027-01-01", to: "2027-04-01" },
    ];
    for (const filter of filters) {
      const whole = await search(filter);
      expect(whole.total).toBeGreaterThan(1);
      const rest = await search({ ...filter, offset: 1 });
      expect(ids(rest)).toEqual(ids(whole).slice(1));
      expect(rest.total).toBe(whole.total);
    }
    expect(await search({ offset: 4 })).toEqual({ total: 4, events: [], cards: [] });
  });

  it("`cards`: what the cells in the chat show, one per event, from the dates still to come", async () => {
    const { cards } = await search();
    expect(cards.map((c) => c.id)).toEqual(["trix:expo-posters", "ab:jazz-night", "ab:lorde", "botanique:two-nights"]);
    expect(cards[2]).toMatchObject({
      image: "https://www.abconcerts.be/img/lorde-small.jpg",
      date: "2027-03-10", time: "20:00", moreDates: 0, soldOut: true, tags: ["Pop", "Indie"], artist: "Lorde",
    });
    expect(cards[0].artist).toBeUndefined();
    expect(cards[3]).toMatchObject({ date: "2027-05-02", moreDates: 1 }); // the venue's own order, like the site's card
    expect((await search({}, "2027-05-02")).cards[0]).toMatchObject({ date: "2027-05-02", moreDates: 0 });
  });

  it("uses the requested language, with the usual fallback", async () => {
    const r = await search({ language: "fr", venue: "ab" });
    expect(r.events.map((e) => e.title)).toEqual(["Jazz Night", "Lorde (FR)"]);
  });
});

describe("searchEventsInput (what zod accepts before our code runs)", () => {
  it("fills in the defaults: language en, limit 10, offset 0", () => {
    expect(searchEventsInput.parse({})).toEqual({ language: "en", limit: 10, offset: 0 });
  });

  it("rejects bad dates, unknown categories and a limit over 50", () => {
    expect(searchEventsInput.safeParse({ from: "tomorrow" }).success).toBe(false);
    expect(searchEventsInput.safeParse({ category: "opera" }).success).toBe(false);
    expect(searchEventsInput.safeParse({ limit: 51 }).success).toBe(false);
    expect(searchEventsInput.safeParse({ language: "de" }).success).toBe(false);
  });
});
