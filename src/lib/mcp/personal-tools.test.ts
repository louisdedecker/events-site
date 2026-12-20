// The user's side of the tools (feature 005, task 4) against the test database. Who the user is: account.test.ts.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { importEvents } from "@/lib/import/import-events";
import { getMarks, setInterested, setSeen } from "@/lib/marks/marks";
import { addToArtistList, getArtistList, setArtistReaction } from "@/lib/your-artists/artist-lists";
import { resetDatabase } from "../../../test/db";
import { ToolInputError } from "./common";
import { getEventDetails, getEventInput } from "./get-event";
import { markEvent, markEventInput } from "./mark-event";
import { reactToArtist, reactToArtistInput } from "./react-to-artist";
import { searchEvents, searchEventsInput } from "./search-events";

const ALICE = "user-alice";
const BOB = "user-bob";
const TODAY = "2026-12-01";
type Args = Record<string, unknown>;

const search = (args: Args = {}, userId: string | undefined = ALICE, today = TODAY) =>
  searchEvents(searchEventsInput.parse(args), { userId, today });
const ids = async (args: Args = {}, userId = ALICE) => (await search(args, userId)).events.map((e) => e.id);
const mark = (args: Args, userId = ALICE, today = TODAY) => markEvent(markEventInput.parse(args), userId, today);
const react = (args: Args, userId = ALICE, today = TODAY) => reactToArtist(reactToArtistInput.parse(args), userId, today);

beforeAll(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {}); // the fixtures contain a broken file on purpose
});
afterAll(() => vi.restoreAllMocks());
beforeEach(async () => {
  await resetDatabase();
  // by date: trix:expo-posters, ab:jazz-night, ab:lorde, botanique:two-nights
  await importEvents({ dir: "test/fixtures/scraped" });
  await getDb().insert(users).values([ALICE, BOB].map((id) => ({ id, name: "", email: `${id}@example.com` })));
});

describe("search_events with an account", () => {
  it("`show`: each of the user's lists, and only theirs", async () => {
    await setInterested(ALICE, "ab:lorde", true);
    await setSeen(ALICE, "trix:expo-posters", true);
    await setArtistReaction(ALICE, "Support Act", "like"); // any artist of the event, like on the site
    await setArtistReaction(ALICE, "Jazz Night", "dislike"); // a concert without artists: its title
    expect(await ids({ show: "interested" })).toEqual(["ab:lorde"]);
    expect(await ids({ show: "seen" })).toEqual(["trix:expo-posters"]);
    expect(await ids({ show: "new", sort: "date" })).toEqual(["ab:jazz-night", "ab:lorde", "botanique:two-nights"]);
    expect(await ids({ show: "liked" })).toEqual(["ab:lorde"]);
    expect(await ids({ show: "disliked" })).toEqual(["ab:jazz-night"]);
    for (const show of ["interested", "seen", "liked", "disliked"]) expect(await ids({ show }, BOB)).toEqual([]);
    expect(await ids({ show: "new" }, BOB)).toHaveLength(4);
  });

  it("`show` combines with the other filters and with `offset`", async () => {
    for (const id of ["ab:lorde", "ab:jazz-night", "trix:expo-posters"]) await setInterested(ALICE, id, true);
    expect(await ids({ show: "interested", venue: "ab" })).toEqual(["ab:jazz-night", "ab:lorde"]);
    expect(await ids({ show: "interested", q: "lorde" })).toEqual(["ab:lorde"]);
    expect(await ids({ show: "interested", city: "Antwerp" })).toEqual(["trix:expo-posters"]);
    const next = await search({ show: "interested", limit: 1, offset: 1 });
    expect(next.total).toBe(3);
    expect(next.events.map((e) => e.id)).toEqual(["ab:jazz-night"]);
  });

  it("\"for you\" by default, by date when asked; `offset` follows that order", async () => {
    await setArtistReaction(ALICE, "Lorde", "like");
    await setArtistReaction(ALICE, "Jazz Night", "dislike");
    const forYou = ["ab:lorde", "trix:expo-posters", "botanique:two-nights", "ab:jazz-night"];
    const byDate = ["trix:expo-posters", "ab:jazz-night", "ab:lorde", "botanique:two-nights"];
    expect(await ids()).toEqual(forYou);
    expect(await ids({ sort: "for-you" })).toEqual(forYou);
    expect(await ids({ sort: "date" })).toEqual(byDate);
    expect(await ids({ offset: 2 })).toEqual(forYou.slice(2));
    expect(await ids({}, BOB)).toEqual(byDate);
  });

  it("each event has the user's marks; without an account there are none", async () => {
    await setInterested(ALICE, "ab:lorde", true);
    await setArtistReaction(ALICE, "lorde", "dislike");
    const { events } = await search({ sort: "date" });
    expect(Object.fromEntries(events.map((e) => [e.id, e.marks]))).toMatchObject({
      "ab:lorde": { interested: true, seen: false, artist: { name: "Lorde", reaction: "dislike" } },
      "ab:jazz-night": { interested: false, seen: false, artist: { name: "Jazz Night", reaction: null } },
      "trix:expo-posters": { interested: false, seen: false },
    });
    expect(events.find((e) => e.id === "trix:expo-posters")!.marks).not.toHaveProperty("artist");
    const open = await searchEvents(searchEventsInput.parse({}), { today: TODAY });
    for (const e of open.events) expect(e).not.toHaveProperty("marks");
  });

  it("something personal without a user never gives an answer", async () => {
    for (const args of [{ show: "liked" }, { sort: "for-you" }]) {
      await expect(searchEvents(searchEventsInput.parse(args), { today: TODAY })).rejects.toThrow("without a user");
    }
  });
});

describe("get_event with an account", () => {
  it("has the user's marks, and doesn't mark the event as seen", async () => {
    await setInterested(ALICE, "ab:lorde", true);
    const details = (userId?: string) => getEventDetails(getEventInput.parse({ id: "ab:lorde" }), { userId, today: TODAY });
    expect((await details(ALICE)).marks).toEqual({
      interested: true, seen: false, artist: { name: "Lorde", reaction: null },
    });
    expect((await details(BOB)).marks).toMatchObject({ interested: false });
    expect(await details()).not.toHaveProperty("marks");
    expect((await getMarks(ALICE)).events["ab:lorde"].seen).toBe(false);
  });
});

describe("mark_event", () => {
  it("interested and seen, on and off, for this user only", async () => {
    expect(await mark({ id: "ab:lorde", mark: "interested" })).toEqual({
      id: "ab:lorde",
      title: "Lorde",
      marks: { interested: true, seen: false, artist: { name: "Lorde", reaction: null } },
      changed: ["ab:lorde"],
    });
    expect((await mark({ id: "ab:lorde", mark: "seen" })).marks).toMatchObject({ interested: true, seen: true });
    expect((await mark({ id: "ab:lorde", mark: "interested", on: false })).marks).toMatchObject({ interested: false, seen: true });
    expect((await mark({ id: "ab:lorde", mark: "seen", on: false })).marks).toMatchObject({ interested: false, seen: false });
    expect((await getMarks(BOB)).events).toEqual({});
  });

  it("an unknown or past event: an error the model can act on, nothing written", async () => {
    await expect(mark({ id: "ab:nope", mark: "seen" })).rejects.toThrow(ToolInputError);
    await expect(mark({ id: "ab:jazz-night", mark: "seen" }, ALICE, "2027-02-15")).rejects.toThrow(/search_events/);
    expect((await getMarks(ALICE)).events).toEqual({});
  });
});

describe("react_to_artist", () => {
  it("by name: like, dislike, clear, for this user only", async () => {
    expect(await react({ artist: " Zaz ", reaction: "like" })).toEqual({ artist: "Zaz", reaction: "like" });
    expect(await getArtistList(ALICE, "like")).toEqual(["Zaz"]);
    await react({ artist: "ZAZ", reaction: "dislike" });
    expect(await getArtistList(ALICE, "like")).toEqual([]);
    expect(await getArtistList(ALICE, "dislike")).toEqual(["ZAZ"]);
    expect(await react({ artist: "zaz", reaction: "clear" })).toEqual({ artist: "zaz", reaction: null });
    expect((await getMarks(ALICE)).artists).toEqual({});
    await react({ artist: "Zaz", reaction: "like" });
    expect((await getMarks(BOB)).artists).toEqual({});
  });

  it("by event: its main artist, named in the answer; the event itself gets no mark", async () => {
    expect(await react({ eventId: "ab:lorde", reaction: "like" })).toEqual({ artist: "Lorde", reaction: "like" });
    expect(await react({ eventId: "ab:jazz-night", reaction: "dislike" })).toEqual({ artist: "Jazz Night", reaction: "dislike" });
    expect((await getMarks(ALICE)).events).toEqual({});
  });

  it("no artist, unknown or past event, no name or both: an error the model can act on", async () => {
    await expect(react({ eventId: "trix:expo-posters", reaction: "like" })).rejects.toThrow(/interested or seen/);
    await expect(react({ eventId: "ab:nope", reaction: "like" })).rejects.toThrow(/search_events/);
    await expect(react({ eventId: "ab:jazz-night", reaction: "like" }, ALICE, "2027-02-15")).rejects.toThrow(ToolInputError);
    for (const args of [{}, { artist: "  " }, { artist: "Zaz", eventId: "ab:lorde" }]) {
      await expect(react({ ...args, reaction: "like" })).rejects.toThrow(/one of the two/);
    }
    expect((await getMarks(ALICE)).artists).toEqual({});
  });

  it("2000 artists: one more is refused, changing or clearing one still works", async () => {
    await addToArtistList(ALICE, "like", Array.from({ length: 2000 }, (_, i) => `band ${i + 1}`));
    await expect(react({ artist: "Zaz", reaction: "like" })).rejects.toThrow(/2000 artists/);
    expect(await react({ artist: "band 1", reaction: "dislike" })).toMatchObject({ reaction: "dislike" });
    await react({ artist: "band 2", reaction: "clear" });
    expect(await react({ artist: "Zaz", reaction: "like" })).toMatchObject({ artist: "Zaz" });
  });
});
