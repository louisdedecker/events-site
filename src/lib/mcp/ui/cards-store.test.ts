// The state behind the event cards in the chat, without a browser: the AI app's side (`callTool`) is a small fake of our
// MCP with its own marks, so a test sees what the server would hold.
import { describe, expect, it, vi } from "vitest";
import { createCardsStore, type CallTool, type CardsAnswer, type CardsStore } from "./cards-store";

type Args = Record<string, unknown> & { offset?: number; limit?: number; language?: "en" | "fr" | "nl" };
type Result = Awaited<ReturnType<CallTool>>;
interface FakeServer {
  ids: string[];
  calls: { name: string; args: Args }[];
  /** replaces the next answers, one each */
  next: (() => Result | Promise<Result>)[];
  answer: (args: Args) => Extract<CardsAnswer, { events: unknown[] }>;
  callTool: CallTool;
  open: (args?: Args) => CardsStore;
}

/** A server with `ids` as its events; "a1" and "a2" are two dates of one show. Every event's artist: "Zaz", or its own. */
function fakeServer(ids: string[], { account = true, artistOf = (id: string) => `Artist ${id}` } = {}) {
  const seen = new Set<string>();
  const server: FakeServer = {
    ids,
    calls: [],
    next: [],
    answer(args) {
      const { offset = 0, limit = 10 } = args;
      const page = server.ids.slice(offset, offset + limit);
      return {
        total: server.ids.length,
        events: page.map((id) => ({
          id, title: id, category: "concert", venue: "AB", city: "Brussels", url: `https://ab.be/${id}`,
          ...(account && { marks: { interested: false, seen: seen.has(id), artist: { name: artistOf(id), reaction: null } } }),
        })),
        ui: {
          language: args.language ?? "en", account, connectUrl: "https://bel-events.test/en/connect-ai", search: args as never,
          cards: page.map((id) => ({ id, date: "2027-01-01", moreDates: 0, soldOut: false, tags: [], artist: artistOf(id), dates: [] })),
        },
      };
    },
    callTool: async (name, args) => {
      server.calls.push({ name, args });
      const next = server.next.shift();
      if (next) return next();
      if (name === "search_events") return { content: [], structuredContent: { ...server.answer(args) } };
      if (name === "mark_event") {
        const changed = String(args.id).startsWith("a") ? ["a1", "a2"] : [String(args.id)];
        if (args.mark === "seen") for (const id of changed) if (args.on) seen.add(id); else seen.delete(id);
        return { content: [], structuredContent: { changed } };
      }
      if (name === "get_event_songs") return { content: [], structuredContent: { audio: { source: "youtube", artist: String(args.id) } } };
      return { content: [], structuredContent: {} };
    },
    open: (args = {}) => createCardsStore(server.answer({ language: "en", ...args }), server.callTool),
  };
  return server;
}
const numbers = (n: number) => Array.from({ length: n }, (_, i) => `e${i + 1}`);
const shown = (store: CardsStore) => store.getState().events.slice(0, store.getState().shown).map((e) => e.id);
const failure = (): Result => ({ content: [], isError: true });

describe("the list", () => {
  it("shows 5 events, then 5 more: first those that came along, then the next ones of the same search", async () => {
    const server = fakeServer(numbers(23));
    const store = server.open({ q: "jazz", show: "new" });
    expect(shown(store)).toEqual(numbers(5));
    expect(store.getState()).toMatchObject({ total: 23, hasMore: true });
    await store.showMore();
    expect(shown(store)).toEqual(numbers(10));
    expect(server.calls).toEqual([]);
    await store.showMore();
    expect(shown(store)).toEqual(numbers(15));
    expect(server.calls[0]).toMatchObject({ name: "search_events", args: { q: "jazz", show: "new", sort: "for-you", offset: 10 } });
    await store.showMore();
    await store.showMore();
    expect(shown(store)).toEqual(numbers(23));
    expect(store.getState().hasMore).toBe(false);
  });

  it("fewer than asked for by the AI: what there is, and the rest on demand", async () => {
    const store = fakeServer(numbers(4)).open({ limit: 3 });
    expect(shown(store)).toEqual(["e1", "e2", "e3"]);
    await store.showMore();
    expect(shown(store)).toEqual(numbers(4));
    expect(store.getState().hasMore).toBe(false);
  });

  it("goes on from the AI's own offset, without an account by date", async () => {
    const server = fakeServer(numbers(14), { account: false });
    const store = server.open({ offset: 5, limit: 5 });
    await store.showMore();
    expect(server.calls[0].args).toMatchObject({ offset: 10, sort: "date" });
    expect(shown(store)).toEqual(numbers(14).slice(5));
  });

  it("nothing found", () => {
    expect(fakeServer([]).open().getState()).toMatchObject({ events: [], shown: 0, total: 0, hasMore: false });
  });

  it("the order moved: no event twice, and none left out", async () => {
    const server = fakeServer(numbers(15));
    const store = server.open({ limit: 5 });
    await store.react("e1", "Artist e1", "dislike"); // its event goes to the end
    server.ids = [...numbers(15).slice(1), "e1"];
    await store.showMore();
    await store.showMore();
    expect(shown(store)).toEqual(numbers(15));
    expect(store.getState().hasMore).toBe(false);
  });

  it("`show: new` gets shorter when events are marked as seen: none left out", async () => {
    const server = fakeServer(numbers(12));
    const store = server.open({ limit: 5, show: "new" });
    await store.toggle("e1", "seen");
    await store.toggle("e2", "seen");
    server.ids = numbers(12).slice(2);
    await store.showMore();
    await store.showMore();
    expect(shown(store)).toEqual(numbers(12));
    expect(store.getState().hasMore).toBe(false);
  });

  it("loading: one request at a time; failed: a message, and the button tries again", async () => {
    const server = fakeServer(numbers(12));
    const store = server.open({ limit: 5 });
    server.next.push(failure);
    const loading = store.showMore();
    expect(store.getState().loading).toBe(true);
    await store.showMore();
    await loading;
    expect(server.calls).toHaveLength(1);
    expect(store.getState()).toMatchObject({ loading: false, loadFailed: true, hasMore: true, shown: 5 });
    await store.showMore();
    expect(store.getState()).toMatchObject({ loadFailed: false, shown: 10 });
  });

  it("one event (get_event): one card, no more", () => {
    const { events, ui } = fakeServer(["e1"]).answer({});
    const store = createCardsStore({ ...events[0], ui: { ...ui, search: undefined } }, vi.fn());
    expect(store.getState()).toMatchObject({ kind: "one", shown: 1, hasMore: false, events: [{ id: "e1", tags: [] }] });
  });
});

describe("the preview", () => {
  const opened = (store: CardsStore) => {
    const { open, events } = store.getState();
    return open === null ? null : events[open].id;
  };
  const seenCalls = (server: FakeServer) =>
    server.calls.filter((c) => c.name === "mark_event").map((c) => [c.args.id, c.args.mark, c.args.on]);
  const songCalls = (server: FakeServer) => server.calls.filter((c) => c.name === "get_event_songs").map((c) => c.args);
  /** lets the calls that nobody waits for (seen, songs) come back */
  const settled = () => new Promise((resolve) => setTimeout(resolve));

  it("opens at the event, walks with ‹ ›, closes on the list as it was", async () => {
    const store = fakeServer(numbers(8)).open();
    expect(opened(store)).toBeNull();
    store.openPreview("e2");
    expect(opened(store)).toBe("e2");
    await store.step(1);
    expect(opened(store)).toBe("e3");
    await store.step(-1);
    await store.step(-1);
    await store.step(-1); // nothing before the first
    expect(opened(store)).toBe("e1");
    store.closePreview();
    expect(opened(store)).toBeNull();
    expect(shown(store)).toEqual(numbers(5));
    await store.step(1); // closed: nothing to walk through
    expect(opened(store)).toBeNull();
  });

  it("past the events of the list: the list has them too afterwards", async () => {
    const store = fakeServer(numbers(8)).open();
    store.openPreview("e5");
    await store.step(1);
    store.closePreview();
    expect(shown(store)).toEqual(numbers(8));
  });

  it("past the events loaded: loads the next ones, and stops at the last", async () => {
    const server = fakeServer(numbers(7), { account: false });
    const store = server.open({ limit: 5 });
    store.openPreview("e5");
    const going = store.step(1);
    expect(store.getState()).toMatchObject({ loading: true, open: 4 });
    await store.step(1); // a second tap while loading
    await going;
    expect(opened(store)).toBe("e6");
    await store.step(1);
    expect(store.getState().hasMore).toBe(false);
    await store.step(1);
    expect(opened(store)).toBe("e7");
    expect(server.calls.filter((c) => c.name === "search_events")).toHaveLength(1);
  });

  it("loading the next ones fails: stays, with a message, and › tries again", async () => {
    const server = fakeServer(numbers(7), { account: false });
    const store = server.open({ limit: 5 });
    store.openPreview("e5");
    await settled();
    server.next.push(failure);
    await store.step(1);
    expect(store.getState()).toMatchObject({ open: 4, loadFailed: true, hasMore: true });
    await store.step(1);
    expect(store.getState()).toMatchObject({ open: 5, loadFailed: false });
  });

  it("closed while the next ones load: stays closed", async () => {
    const store = fakeServer(numbers(7), { account: false }).open({ limit: 5 });
    store.openPreview("e5");
    const going = store.step(1);
    store.closePreview();
    await going;
    expect(opened(store)).toBeNull();
  });

  it("seen: each event once, its show's other dates follow; not again for one that is seen", async () => {
    const server = fakeServer(["e1", "a1", "a2", "e2"]);
    const store = server.open({ show: "new" });
    store.openPreview("e1");
    expect(store.getState().marks.events.e1.seen).toBe(true);
    await settled();
    for (const delta of [1, 1, 1, -1, -1, -1] as const) {
      await store.step(delta);
      await settled();
    }
    expect(seenCalls(server)).toEqual([["e1", "seen", true], ["a1", "seen", true], ["e2", "seen", true]]);
  });

  it("walking marks events as seen, so `show: new` gets shorter: › skips none", async () => {
    const server = fakeServer(numbers(9));
    const store = server.open({ limit: 3, show: "new" });
    store.openPreview("e1");
    const walked = ["e1"];
    for (let i = 0; i < 8; i++) {
      await settled();
      server.ids = numbers(9).filter((id) => !walked.includes(id));
      await store.step(1);
      walked.push(opened(store)!);
    }
    expect(walked).toEqual(numbers(9));
  });

  it("seen isn't saved: goes back without a message, the user didn't tap anything", async () => {
    const server = fakeServer(["e1"]);
    server.next.push(() => ({ content: [], structuredContent: { audio: {} } }), failure); // songs, then seen
    const store = server.open();
    store.openPreview("e1");
    await settled();
    expect(store.getState()).toMatchObject({ failed: null, marks: { events: { e1: { seen: false } } } });
  });

  it("without an account nothing is marked", async () => {
    const server = fakeServer(numbers(3), { account: false });
    const store = server.open();
    store.openPreview("e1");
    await store.step(1);
    await settled();
    expect(seenCalls(server)).toEqual([]);
  });

  it("the songs: once per artist, in the language of the search", async () => {
    const server = fakeServer(["e1", "e2", "e3"], { artistOf: (id) => (id === "e3" ? "Korn" : "Zaz") });
    const store = server.open({ language: "fr" });
    store.openPreview("e1");
    expect(store.getState().songs.Zaz).toEqual({ status: "loading" });
    await store.step(1);
    await store.step(1);
    await settled();
    expect(songCalls(server)).toEqual([{ id: "e1", language: "fr" }, { id: "e3", language: "fr" }]);
    expect(store.getState().songs).toMatchObject({ Zaz: { status: "ready", audio: { artist: "e1" } }, Korn: { status: "ready" } });
  });

  it("the songs fail: an error for that artist, asked again the next time", async () => {
    const server = fakeServer(["e1"], { account: false });
    const store = server.open();
    server.next.push(failure);
    store.openPreview("e1");
    await settled();
    expect(store.getState().songs["Artist e1"]).toEqual({ status: "error" });
    store.openPreview("e1");
    await settled();
    expect(store.getState().songs["Artist e1"]).toMatchObject({ status: "ready" });
  });

  it("the answer about one event is its preview: seen, songs, nothing to walk to or close", async () => {
    const server = fakeServer(["e1"]);
    const { events, ui } = server.answer({});
    const store = createCardsStore({ ...events[0], ui: { ...ui, search: undefined } }, server.callTool);
    expect(opened(store)).toBe("e1");
    await settled();
    expect(seenCalls(server)).toEqual([["e1", "seen", true]]);
    expect(songCalls(server)).toHaveLength(1);
    await store.step(1);
    store.closePreview();
    expect(opened(store)).toBe("e1");
    expect(server.calls.map((c) => c.name)).not.toContain("search_events");
  });
});

describe("the marks", () => {
  const mark = (store: CardsStore, id: string) => store.getState().marks.events[id];

  it("a tap shows at once, then saves", async () => {
    const server = fakeServer(["e1", "e2"]);
    const store = server.open({ language: "fr" });
    const saving = store.toggle("e1", "interested");
    expect(mark(store, "e1").interested).toBe(true);
    await saving;
    expect(server.calls).toEqual([{ name: "mark_event", args: { id: "e1", mark: "interested", on: true, language: "fr" } }]);
    expect(mark(store, "e2").interested).toBe(false);
    await store.toggle("e1", "interested");
    expect(server.calls[1].args).toMatchObject({ on: false });
    expect(mark(store, "e1").interested).toBe(false);
  });

  it("seen: the show's other dates follow, also one that is loaded later", async () => {
    const server = fakeServer(["a1", "e1", "e2", "e3", "e4", "a2"]);
    const store = server.open({ limit: 5, sort: "date" });
    await store.toggle("a1", "seen");
    await store.showMore();
    expect(mark(store, "a2")).toMatchObject({ seen: true, interested: false });
    await store.toggle("a2", "seen");
    expect(mark(store, "a1").seen).toBe(false);
  });

  it("like: every card of the artist follows, however the name is written; the same thumb again clears it", async () => {
    const server = fakeServer(["e1", "e2"], { artistOf: (id) => (id === "e1" ? "The Black Keys" : "black keys") });
    const store = server.open();
    await store.react("e1", "The Black Keys", "like");
    expect(store.reactionTo("black keys")).toBe("like");
    expect(store.reactionTo("Zaz")).toBeNull();
    await store.react("e2", "black keys", "dislike");
    expect(store.reactionTo("The Black Keys")).toBe("dislike");
    await store.react("e2", "black keys", "dislike");
    expect(store.reactionTo("The Black Keys")).toBeNull();
    expect(server.calls.map((c) => [c.name, c.args.reaction])).toEqual([
      ["react_to_artist", "like"], ["react_to_artist", "dislike"], ["react_to_artist", "clear"],
    ]);
  });

  it.each([
    ["an error from our MCP", failure],
    ["the AI app refuses the call", () => Promise.reject(new Error("denied"))],
  ])("%s: the button goes back, with a message on that card until the next tap", async (_, answer) => {
    const server = fakeServer(["e1", "e2"]);
    const store = server.open();
    server.next.push(answer, answer);
    await store.toggle("e1", "interested");
    expect(mark(store, "e1").interested).toBe(false);
    expect(store.getState().failed).toEqual({ eventId: "e1", reason: "error" });
    await store.react("e2", "Artist e2", "like");
    expect(store.reactionTo("Artist e2")).toBeNull();
    expect(store.getState().failed).toEqual({ eventId: "e2", reason: "error" });
    await store.toggle("e1", "interested");
    expect(store.getState().failed).toBeNull();
    expect(mark(store, "e1").interested).toBe(true);
  });

  it("too many artists: its own message", async () => {
    const server = fakeServer(["e1"]);
    const store = server.open();
    server.next.push(() => ({ content: [], isError: true, _meta: { "bel-events/reason": "tooManyArtists" } }));
    await store.react("e1", "Artist e1", "like");
    expect(store.getState().failed).toEqual({ eventId: "e1", reason: "tooManyArtists" });
  });

  it("fast taps: one save at a time, the last tap wins", async () => {
    const server = fakeServer(["e1"]);
    const store = server.open();
    await Promise.all([1, 2, 3].map(() => store.toggle("e1", "interested"))); // on, off, on
    expect(mark(store, "e1").interested).toBe(true);
    expect(server.calls.map((c) => c.args.on)).toEqual([true]); // what was saved first is what is wanted last
    await Promise.all([1, 2].map(() => store.toggle("e1", "interested"))); // off, on
    expect(server.calls.map((c) => c.args.on)).toEqual([true, false, true]);
  });

  it.each<[string, () => Result | Promise<Result>]>([
    ["our answer", () => ({ content: [], isError: true, _meta: { "mcp/www_authenticate": ["Bearer …"] } })],
    ["the AI app's error", () => Promise.reject(new Error("HTTP 401: Unauthorized"))],
  ])("the login is gone (%s): the mark goes back and the cards are those without an account", async (_, answer) => {
    const server = fakeServer(["e1"]);
    const store = server.open();
    server.next.push(answer);
    await store.toggle("e1", "seen");
    expect(mark(store, "e1").seen).toBe(false);
    expect(store.getState()).toMatchObject({ account: false, failed: { eventId: "e1", reason: "login" } });
  });
});
