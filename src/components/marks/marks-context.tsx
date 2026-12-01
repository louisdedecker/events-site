"use client";
// What the user tapped in THIS browser tab since the last page load (task 028). The server renders every button
// with the state from the database (`initial`); a tap changes it here at once, then the Server Action saves it.
//
// Why a context and not a useState per button: the same artist can be on 3 cards of the page, and the same event is
// on its card AND in the detail overlay. They all read the state from here, so a tap updates every copy.
// It lives in the /events layout (around the list and the @modal overlay), so it survives a client-side navigation;
// a page load starts again from the database.
import { createContext, use, useCallback, useMemo, useState, type ReactNode } from "react";
import type { EventMark, Reaction } from "@/lib/marks/types";

interface Overrides {
  events: Record<string, Partial<EventMark>>;
  artists: Record<string, Reaction | null>; // null = cleared (different from "not tapped": undefined)
}

interface MarksContextValue {
  overrides: Overrides;
  setEvent: (id: string, change: Partial<EventMark>) => void;
  setArtist: (key: string, reaction: Reaction | null) => void;
  /** The "Next" pop-up's "yes": these events become seen, except the ones the user is interested in (decision 6). */
  setPageSeen: (initial: Record<string, EventMark>) => void;
}

const MarksContext = createContext<MarksContextValue | null>(null);

export function MarksProvider({ children }: { children: ReactNode }) {
  const [overrides, setOverrides] = useState<Overrides>({ events: {}, artists: {} });
  // useCallback: stable functions, so the buttons don't re-render for nothing
  const setEvent = useCallback(
    (id: string, change: Partial<EventMark>) =>
      setOverrides((o) => ({ ...o, events: { ...o.events, [id]: { ...o.events[id], ...change } } })),
    [],
  );
  const setArtist = useCallback(
    (key: string, reaction: Reaction | null) =>
      setOverrides((o) => ({ ...o, artists: { ...o.artists, [key]: reaction } })),
    [],
  );
  const setPageSeen = useCallback(
    (initial: Record<string, EventMark>) =>
      setOverrides((o) => {
        const events = { ...o.events };
        for (const [id, mark] of Object.entries(initial)) {
          if (!{ ...mark, ...o.events[id] }.interested) events[id] = { ...o.events[id], seen: true };
        }
        return { ...o, events };
      }),
    [],
  );
  const value = useMemo(
    () => ({ overrides, setEvent, setArtist, setPageSeen }),
    [overrides, setEvent, setArtist, setPageSeen],
  );
  return <MarksContext value={value}>{children}</MarksContext>;
}

function useMarksContext(): MarksContextValue {
  const ctx = use(MarksContext);
  if (!ctx) throw new Error("mark buttons must be inside <MarksProvider> (events/layout.tsx)");
  return ctx;
}

/** The event's mark: the last tap in this tab, otherwise what the server sent. */
export function useEventMark(id: string, initial: EventMark): [EventMark, (change: Partial<EventMark>) => void] {
  const { overrides, setEvent } = useMarksContext();
  return [{ ...initial, ...overrides.events[id] }, (change) => setEvent(id, change)];
}

/** The artist's reaction: the last tap in this tab, otherwise what the server sent. */
export function useArtistReaction(
  key: string,
  initial: Reaction | null,
): [Reaction | null, (reaction: Reaction | null) => void] {
  const { overrides, setArtist } = useMarksContext();
  const value = key in overrides.artists ? overrides.artists[key] : initial;
  return [value, (reaction) => setArtist(key, reaction)];
}

/** For the "Next" pop-up (next-button.tsx). */
export function useSetPageSeen() {
  return useMarksContext().setPageSeen;
}
