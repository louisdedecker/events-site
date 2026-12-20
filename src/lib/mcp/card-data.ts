// What the event cards page in the chat needs besides the text for the model (feature 005, task 6). The route sends it
// in `structuredContent.ui`; the page (ui/cards-store.ts) reads it there. Only the types are used in the browser.
import { toCellEvent, type CellEvent } from "@/lib/events/cell-event";
import type { Event, Session } from "@/types/events-entities";
import type { SearchEventsArgs } from "./search-events";

/** What the cell shows and the model's version of the event doesn't have, or has in another form. */
export type EventCardData = Omit<CellEvent, "title" | "subtitle" | "category" | "url" | "venue" | "city">;

/** `sessions`: the dates still to come, at least one (never past events); the card starts at the first. */
export function eventCardData(event: Event, sessions: Session[]): EventCardData {
  const { id, image, date, time, moreDates, soldOut, price, tags, artist } = toCellEvent({ ...event, sessions } as Event);
  return { id, image, date, time, moreDates, soldOut, price, tags, artist };
}

export interface CardsUi {
  /** one per event of the answer, in the same order */
  cards: EventCardData[];
  language: SearchEventsArgs["language"];
  /** with an account the cards have their mark buttons */
  account: boolean;
  /** the "Connect your AI" page */
  connectUrl: string;
  /** the search behind a list, for "Show more"; none for one event */
  search?: SearchEventsArgs;
}
