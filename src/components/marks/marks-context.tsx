"use client";
// What the user tapped in THIS browser tab since the last page load (task 028). The server renders every button
// with the state from the database (`initial`); a tap changes it here at once, then the Server Action saves it.
//
// Why shared state and not a useState per button: the same artist can be on 3 cards of the page, and the same event
// is on its card AND in the detail overlay. They all read the state from here, so a tap updates every copy.
// It lives in the root layout ([locale]/layout.tsx), so it survives a client-side navigation; a page load starts again
// from the database, and so does a visit to the profile (useForgetTaps: its artist lists change the same data).
//
// The taps belong to ONE user. With cacheComponents, Next keeps a page you leave alive but hidden (React <Activity>),
// so this store survives a trip to /profile and the logout there: back on /events, the old taps would still show on
// top of the server's "no marks". <MarksOwner> (rendered by each page with mark buttons) tells the store who is
// looking; when that changes (logout, another account), the taps are forgotten.
//
// Code review (task 032, rule `rerender-derived-state`): a small store + useSyncExternalStore, not the taps in a
// context value. With a context, every tap gave the context a new value, and React re-rendered EVERY button that
// reads it: ~4 per card, so ~800 buttons on a page of 200 (~3500 with "all") for one tap. Now the context only holds
// the store (the same object for the whole visit, so it never triggers a render), and each button subscribes to ITS
// slice (`events[id]`, `artists[key]`): React re-renders a button only when its own slice changes.
import { createContext, use, useEffect, useLayoutEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { pageAllSeen } from "@/lib/marks/page-seen";
import { useRouter } from "@/i18n/navigation";
import type { EventMark, Reaction } from "@/lib/marks/types";

interface Overrides {
  events: Record<string, Partial<EventMark>>;
  artists: Record<string, Reaction | null>; // null = cleared (different from "not tapped": undefined)
}

/**
 * The taps, outside React. A change replaces only the entries it touches (new `events[id]` object), the other
 * entries keep the same object: that is how a button's slice "didn't change" (Object.is) and it skips the render.
 */
export function createMarksStore() {
  let overrides: Overrides = { events: {}, artists: {} };
  // whose taps these are: a user id, null = logged out, undefined = not known yet (first page of the visit)
  let owner: string | null | undefined;
  const listeners = new Set<() => void>();

  function update(next: Overrides) {
    overrides = next;
    for (const listener of listeners) listener(); // each subscribed button compares its slice, re-renders if changed
  }

  /** Back to what the server says. Returns whether there was a tap to forget. */
  function forget(): boolean {
    if (Object.keys(overrides.events).length + Object.keys(overrides.artists).length === 0) return false;
    update({ events: {}, artists: {} });
    return true;
  }

  return {
    forget,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    /** Who is looking at the page now. Another user than before (logout, other account): forget the taps. */
    setOwner(userId: string | null) {
      const changed = owner !== undefined && owner !== userId;
      owner = userId;
      if (changed) forget();
    },
    eventOverride: (id: string) => overrides.events[id],
    artistOverride: (key: string) => (key in overrides.artists ? overrides.artists[key] : undefined),
    setEvent(id: string, change: Partial<EventMark>) {
      update({ ...overrides, events: { ...overrides.events, [id]: { ...overrides.events[id], ...change } } });
    },
    setArtist(key: string, reaction: Reaction | null) {
      update({ ...overrides, artists: { ...overrides.artists, [key]: reaction } });
    },
    /** Several events at once, as answered by the server: a whole page, or the other dates of a show. */
    setSeen(ids: string[], seen: boolean) {
      if (ids.length === 0) return; // nothing changed: don't wake up the buttons
      const events = { ...overrides.events };
      for (const id of ids) events[id] = { ...overrides.events[id], seen };
      update({ ...overrides, events });
    },
  };
}

type MarksStore = ReturnType<typeof createMarksStore>;

const MarksContext = createContext<MarksStore | null>(null);

export function MarksProvider({ children }: { children: ReactNode }) {
  // one store per mount of the root layout; useState(fn) creates it on the first render only
  const [store] = useState(createMarksStore);
  return <MarksContext value={store}>{children}</MarksContext>;
}

function useMarksStore(): MarksStore {
  const store = use(MarksContext);
  if (!store) throw new Error("mark buttons must be inside <MarksProvider> ([locale]/layout.tsx)");
  return store;
}

/** Rendered by every page with mark buttons (list, detail page, overlay): tells the store who is looking.
 *  useLayoutEffect: runs before the browser paints, so the old taps never flash after a logout. */
export function MarksOwner({ userId }: { userId: string | null }) {
  const store = useMarksStore();
  useLayoutEffect(() => store.setOwner(userId), [store, userId]);
  return null;
}

/**
 * For a page that changes the same data without the mark buttons (the profile's artist lists, feature 004). Each time
 * it is shown, coming back included (<Activity> runs the effects again): the taps are saved, so forget them and render
 * again from the database. router.refresh() also empties the browser's cache of visited pages, so the events list gets
 * its marks from the server next time, without an old tap on top.
 */
export function useForgetTaps() {
  const store = useMarksStore();
  const router = useRouter();
  useEffect(() => {
    if (store.forget()) router.refresh();
  }, [store, router]);
}

// on the server (and while hydrating) nothing has been tapped yet: no override
const noOverride = () => undefined;

/** The event's mark: the last tap in this tab, otherwise what the server sent. */
export function useEventMark(id: string, initial: EventMark): [EventMark, (change: Partial<EventMark>) => void] {
  const store = useMarksStore();
  const override = useSyncExternalStore(store.subscribe, () => store.eventOverride(id), noOverride);
  return [{ ...initial, ...override }, (change) => store.setEvent(id, change)];
}

/** The artist's reaction: the last tap in this tab, otherwise what the server sent. */
export function useArtistReaction(
  key: string,
  initial: Reaction | null,
): [Reaction | null, (reaction: Reaction | null) => void] {
  const store = useMarksStore();
  const override = useSyncExternalStore(store.subscribe, () => store.artistOverride(key), noOverride);
  return [override === undefined ? initial : override, (reaction) => store.setArtist(key, reaction)];
}

/** For "Mark all events as seen / not seen" (mark-page-seen-button.tsx): whether every event of the page is seen
 *  (a boolean snapshot: the button re-renders only when it flips), and the setter. */
export function usePageSeen(initial: Record<string, EventMark>) {
  const store = useMarksStore();
  const allSeen = useSyncExternalStore(
    store.subscribe,
    () => pageAllSeen(Object.entries(initial).map(([id, mark]) => ({ ...mark, ...store.eventOverride(id) }))),
    () => pageAllSeen(Object.values(initial)),
  );
  return { allSeen, setSeen: store.setSeen };
}

/** Read / change the mark of any event, chosen at the time of the call, not at render (the preview pop-up, task 035,
 *  shows one event after the other). Doesn't subscribe: the component using it doesn't re-render on a tap. */
export function useEventMarks() {
  const store = useMarksStore();
  return {
    read: (id: string, initial: EventMark): EventMark => ({ ...initial, ...store.eventOverride(id) }),
    set: store.setEvent,
    /** After a "seen" tap or a dislike is saved: the other events it changed, from the server's answer. Not the
     *  tapped event: it already shows the last tap, which can be newer than this answer. */
    setOthers: (tapped: string, ids: string[], seen: boolean) => store.setSeen(ids.filter((id) => id !== tapped), seen),
  };
}
