// The state behind the event cards in the chat (feature 005, task 6): which events are loaded and shown, the user's marks,
// what is being saved. No browser and no React in it: it gets the tool's answer and a way to call our tools (through the
// AI app), the page draws `getState()` (event-cards.tsx).
import type { CellEvent } from "@/lib/events/cell-event";
import type { EventMark, Reaction } from "@/lib/marks/types";
import { artistMatchKey } from "@/lib/your-artists/names";
import type { CardsUi } from "../card-data";
import type { EventMarks } from "../event-marks";

type AnswerEvent = Pick<CellEvent, "id" | "title" | "subtitle" | "category" | "venue" | "city" | "url"> & { marks?: EventMarks };
/** `structuredContent` of search_events (`events`) or get_event (the event itself). */
export type CardsAnswer = { ui: CardsUi } & ({ events: AnswerEvent[]; total: number } | (AnswerEvent & { events?: undefined; total?: undefined }));

/** Calls one of our tools, through the AI app. */
export type CallTool = (
  name: string,
  args: Record<string, unknown>,
) => Promise<{ structuredContent?: unknown; isError?: boolean; _meta?: Record<string, unknown>; content?: unknown }>;

export interface CardsState {
  /** a search, or one event */
  kind: "list" | "one";
  /** everything loaded, each event once; the list shows the first `shown` */
  events: CellEvent[];
  shown: number;
  /** all the events of the search */
  total: number;
  hasMore: boolean;
  loading: boolean;
  loadFailed: boolean;
  /** false: no mark buttons; becomes false when the login is gone */
  account: boolean;
  marks: {
    events: Record<string, Partial<EventMark>>;
    /** by artistMatchKey, so every card of an artist follows */
    artists: Record<string, Reaction | null>;
  };
  /** the last mark that couldn't be saved, until the next tap */
  failed: { eventId: string; reason: FailReason } | null;
}
type FailReason = "error" | "login" | "tooManyArtists";

const STEP = 5;
/** How many events one request brings: a few taps on "Show more". */
const BATCH = 20;
const MAX_BATCH = 50; // search_events' limit

class CallFailed extends Error {
  constructor(readonly reason: FailReason) {
    super(reason);
  }
}

export type CardsStore = ReturnType<typeof createCardsStore>;

export function createCardsStore(answer: CardsAnswer, callTool: CallTool) {
  const { language, search, connectUrl } = answer.ui;
  // the order of the first answer, also when the account is connected or gone in the meantime
  const sort = search?.sort ?? (answer.ui.account ? "for-you" : "date");
  const start = search?.offset ?? 0;

  let state: CardsState = {
    kind: answer.events ? "list" : "one",
    events: [], shown: 0, total: 0, hasMore: false, loading: false, loadFailed: false,
    account: answer.ui.account,
    marks: { events: {}, artists: {} },
    failed: null,
  };
  const listeners = new Set<() => void>();
  function set(change: Partial<CardsState>) {
    state = { ...state, ...change };
    state.hasMore = state.shown < state.events.length || !ended;
    for (const listener of listeners) listener();
  }

  // ---- loading ----
  let position = start; // where the next request starts in the search
  let ended = true; // nothing further than `position`
  // A saved mark can change the search on the server: "for you" moves events, "new" loses the seen ones. Then counting on
  // from `position` could skip events: look again from the start, the ones we have are left out.
  let startAgain = false;

  function add(page: CardsAnswer) {
    const list = page.events ?? [page];
    const known = new Set(state.events.map((e) => e.id));
    const events = [...state.events];
    const marks = { events: { ...state.marks.events }, artists: { ...state.marks.artists } };
    list.forEach((event, i) => {
      if (known.has(event.id)) return;
      const { id, title, subtitle, category, venue, city, url } = event;
      events.push({ ...page.ui.cards[i], id, title, subtitle, category, venue, city, url });
      if (!event.marks) return;
      const { interested, seen, artist } = event.marks;
      // a mark changed on this page is newer than the answer
      marks.events[id] = { interested, seen, ...marks.events[id] };
      const key = artist && artistMatchKey(artist.name);
      if (key && !(key in marks.artists)) marks.artists[key] = artist.reaction;
    });
    position += list.length;
    const total = page.total ?? 1;
    ended = !startAgain && (list.length === 0 || position >= total);
    set({ events, marks, total: Math.max(total, events.length) });
  }

  async function showMore() {
    if (state.loading) return;
    const wanted = state.shown + STEP;
    set({ loading: true, loadFailed: false });
    let loadFailed = false;
    try {
      while (state.events.length < wanted && !ended) {
        if (startAgain) position = start;
        startAgain = false;
        const limit = position - start < state.events.length ? MAX_BATCH : BATCH;
        add((await call("search_events", { ...search, sort, offset: position, limit })) as CardsAnswer);
      }
    } catch {
      loadFailed = true;
    }
    set({ loading: false, loadFailed, shown: Math.min(wanted, state.events.length) });
  }

  // ---- calling our tools ----
  async function call(name: string, args: Record<string, unknown>): Promise<unknown> {
    let reason: FailReason = "error";
    try {
      const result = await callTool(name, args);
      if (!result.isError && result.structuredContent) return result.structuredContent;
      if (result._meta?.["mcp/www_authenticate"]) reason = "login";
      else if (result._meta?.["bel-events/reason"] === "tooManyArtists") reason = "tooManyArtists";
    } catch (err) {
      // the AI app gives our 401 in its own words
      if (/\b401\b|unauthori[sz]ed/i.test(String(err))) reason = "login";
    }
    if (reason === "login") set({ account: false });
    throw new CallFailed(reason);
  }

  // ---- marks ----
  const setMark = (id: string, change: Partial<EventMark>) =>
    set({ marks: { ...state.marks, events: { ...state.marks.events, [id]: { ...state.marks.events[id], ...change } } } });

  /** The saves under way, by button. One at a time per button, so fast taps can't arrive in the wrong order. */
  const saves = new Map<string, { saved: unknown; wanted: unknown }>();

  async function change<T>(
    button: string,
    eventId: string,
    { from, to, show, save }: { from: T; to: T; show: (value: T) => void; save: (value: T) => Promise<void> },
  ) {
    show(to);
    set({ failed: null });
    const underWay = saves.get(button);
    if (underWay) {
      underWay.wanted = to; // saved by the loop below, of the first tap
      return;
    }
    const current = { saved: from, wanted: to };
    saves.set(button, current);
    try {
      while (current.wanted !== current.saved) {
        const value = current.wanted;
        await save(value);
        current.saved = value;
        startAgain = !ended;
      }
    } catch (err) {
      show(current.saved);
      set({ failed: { eventId, reason: err instanceof CallFailed ? err.reason : "error" } });
    } finally {
      saves.delete(button);
    }
  }

  function toggle(id: string, mark: keyof EventMark): Promise<void> {
    const from = state.marks.events[id]?.[mark] ?? false;
    return change(`${mark} ${id}`, id, {
      from,
      to: !from,
      show: (on) => setMark(id, { [mark]: on }),
      save: async (on) => {
        const { changed = [] } = (await call("mark_event", { id, mark, on, language })) as { changed?: string[] };
        // "seen" covers every date of the show; a date with a save of its own under way keeps what was tapped
        for (const other of changed) if (!saves.has(`${mark} ${other}`)) setMark(other, { [mark]: on });
      },
    });
  }

  const reactionTo = (artist: string): Reaction | null => state.marks.artists[artistMatchKey(artist)] ?? null;

  /** `eventId`: the card that was tapped, for the message. */
  function react(eventId: string, artist: string, thumb: Reaction): Promise<void> {
    const key = artistMatchKey(artist);
    const from = reactionTo(artist);
    return change<Reaction | null>(`artist ${key}`, eventId, {
      from,
      to: from === thumb ? null : thumb, // a tap on the highlighted thumb clears it
      show: (reaction) => set({ marks: { ...state.marks, artists: { ...state.marks.artists, [key]: reaction } } }),
      save: async (reaction) => {
        await call("react_to_artist", { artist, reaction: reaction ?? "clear", language });
      },
    });
  }

  add(answer);
  set({ shown: Math.min(STEP, state.events.length) });

  return {
    language,
    connectUrl,
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    showMore,
    toggle,
    reactionTo,
    react,
  };
}
