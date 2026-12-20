import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { importEvents } from "@/lib/import/import-events";
import { resetDatabase } from "../../../test/db";
import { ToolInputError } from "./common";
import { getEventDetails, getEventInput, MAX_DESCRIPTION, shorten } from "./get-event";

const details = (args: Record<string, unknown>, today = "2026-12-01") =>
  getEventDetails(getEventInput.parse(args), { today });

describe("getEventDetails (database)", () => {
  beforeAll(async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await resetDatabase();
    await importEvents({ dir: "test/fixtures/scraped" });
  });
  afterAll(() => vi.restoreAllMocks());

  it("returns the details of one event, sessions included", async () => {
    const e = await details({ id: "ab:lorde" });
    expect(e).toMatchObject({ id: "ab:lorde", title: "Lorde", category: "concert", tags: ["Pop", "Indie"] });
    expect(e.description).toBeTruthy();
    expect(e.image).toBe("https://www.abconcerts.be/img/lorde.jpg"); // task 031: the big card's image
    expect(e.sessions[0]).toMatchObject({ start: "2027-03-10T20:00:00+01:00", doors: "19:00" });
  });

  it("in the requested language", async () => {
    expect((await details({ id: "ab:lorde", language: "fr" })).title).toBe("Lorde (FR)");
  });

  it("an unknown id is an error the model can act on", async () => {
    await expect(details({ id: "ab:nope" })).rejects.toThrow(ToolInputError);
    await expect(details({ id: "ab:nope" })).rejects.toThrow(/search_events/);
  });

  it("a past event is not found; the sessions already over are left out", async () => {
    await expect(details({ id: "ab:jazz-night" }, "2027-02-15")).rejects.toThrow(ToolInputError);
    const e = await details({ id: "botanique:two-nights" }, "2027-05-02");
    expect(e.sessions.map((s) => s.date)).toEqual(["2027-05-02"]);
  });
});

describe("shorten", () => {
  it("leaves a short text alone", () => {
    expect(shorten("Short.")).toBe("Short.");
  });

  it(`cuts a long text to ${MAX_DESCRIPTION} characters, on a word boundary, with …`, () => {
    const long = "word ".repeat(200).trim(); // 999 characters
    const cut = shorten(long);
    expect(cut.length).toBeLessThanOrEqual(MAX_DESCRIPTION);
    expect(cut.endsWith("word…")).toBe(true);
  });
});
