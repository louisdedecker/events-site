// The state behind the event cards in the chat (feature 005): which events are loaded and shown, the event in the preview
// and its songs, the user's marks, what is being saved. No browser and no React in it: it gets the tool's answer and a way to call our tools (through the
// AI app), the page draws `getState()` (event-cards.tsx).
import type { SongsState } from "@/components/event-cell/songs";
import { previewArtist, type CellEvent } from "@/lib/events/cell-event";
import type { EventMark, Reaction } from "@/lib/marks/types";
import type { ArtistAudio } from "@/lib/previews/artist-audio";
import { artistMatchKey } from "@/lib/your-artists/names";
import type { CardsUi, EventCardData } from "../card-data";
import type { EventMarks } from "../event-marks";

type AnswerEvent = Pick<CellEvent, "id" | "title" | "subtitle" | "category" | "venue" | "city" | "url"> & { marks?: EventMarks };
/** `structuredContent` of search_events (`events`) or get_event (the event itself). */
export type CardsAnswer = { ui: CardsUi } & ({ events: AnswerEvent[]; total: number } | (AnswerEvent & { events?: undefined; total?: undefined }));

export type CardEvent = CellEvent & Pick<EventCardData, "dates">;

/** Calls one of our tools, through the AI app. */
export type CallTool = (
  name: string,
  args: Record<string, unknown>,
) => Promise<{ structuredContent?: unknown; isError?: boolean; _meta?: Record<string, unknown>; content?: unknown }>;

export interface CardsState {
  /** a search, or one event */
  kind: "list" | "one";
  /** everything loaded, each event once; the list shows the first `shown` */
  events: CardEvent[];
  shown: number;
  /** the event in the preview, its place in `events`; null: the list. One event: always 0 */
  open: number | null;
  /** by artist (previewArtist) */
  songs: Record<string, SongsState>;
  /** the AI app doesn't let the page load Deezer's player or Apple's clips */
  songsBlocked: boolean;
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
    events: [], shown: 0, open: null, songs: {}, songsBlocked: false, total: 0, hasMore: false, loading: false, loadFailed: false,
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
    set({ events, marks, total: Math.max(total, events.length && start + events.length) });
  }

  /** Until there are `wanted` events, or no more. */
  async function load(wanted: number) {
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
    set({ loading: false, loadFailed });
  }

  async function showMore() {
    if (state.loading) return;
    const wanted = state.shown + STEP;
    await load(wanted);
    set({ shown: Math.max(state.shown, Math.min(wanted, state.events.length)) });
  }

  // ---- the preview ----
  function openPreview(index: number) {
    const event = state.events[index];
    if (!event) return;
    // the list then has this event too, when the preview closes
    const shown = Math.min(Math.ceil((index + 1) / STEP) * STEP, state.events.length);
    set({ open: index, shown: Math.max(state.shown, shown), failed: null, loadFailed: false });
    void loadSongs(event);
    // showing an event = seen, as on the site (M20)
    if (state.account && !state.marks.events[event.id]?.seen) void toggle(event.id, "seen", { quiet: true });
  }

  function closePreview() {
    if (state.kind === "list") set({ open: null, failed: null, loadFailed: false });
  }

  /** ‹ › and the swipe. Past the events loaded, the next ones are loaded first. */
  async function step(delta: -1 | 1) {
    const from = state.open;
    if (from === null || state.loading) return;
    if (from + delta >= state.events.length) await load(from + delta + 1);
    if (state.open === from) openPreview(from + delta); // not closed in the meantime
  }

  async function loadSongs(event: CardEvent) {
    const artist = previewArtist(event);
    const known = state.songs[artist];
    if (known && known.status !== "error") return;
    const setSongs = (songs: SongsState) => set({ songs: { ...state.songs, [artist]: songs } });
    setSongs({ status: "loading" });
    try {
      const { audio } = (await call("get_event_songs", { id: event.id, language })) as { audio: ArtistAudio };
      setSongs({ status: "ready", audio });
    } catch {
      setSongs({ status: "error" });
    }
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
    { from, to, show, save, quiet = false }: {
      from: T;
      to: T;
      show: (value: T) => void;
      save: (value: T) => Promise<void>;
      /** no message when it fails: the user didn't tap anything */
      quiet?: boolean;
    },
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
      if (!quiet) set({ failed: { eventId, reason: err instanceof CallFailed ? err.reason : "error" } });
    } finally {
      saves.delete(button);
    }
  }

  function toggle(id: string, mark: keyof EventMark, { quiet = false } = {}): Promise<void> {
    const from = state.marks.events[id]?.[mark] ?? false;
    return change(`${mark} ${id}`, id, {
      from,
      to: !from,
      quiet,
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
  if (state.kind === "one") openPreview(0);

  return {
    language,
    connectUrl,
    /** how many events of the search come before the first one here */
    start,
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    showMore,
    openPreview: (id: string) => openPreview(state.events.findIndex((e) => e.id === id)),
    closePreview,
    step,
    blockSongs: () => set({ songsBlocked: true }),
    toggle: (id: string, mark: keyof EventMark) => toggle(id, mark),
    reactionTo,
    react,
  };
}
