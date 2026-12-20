// What the event cards page in the chat needs besides the text for the model (feature 005, task 6). The route sends it
// in `structuredContent.ui`; the page (ui/cards-store.ts) reads it there. Only the types are used in the browser.
import { toCellEvent, type CellEvent } from "@/lib/events/cell-event";
import type { Event, IsoDate, Session, SessionStatus } from "@/types/events-entities";
import type { SearchEventsArgs } from "./search-events";

/** What the cell shows and the model's version of the event doesn't have, or has in another form. */
export type EventCardData = Omit<CellEvent, "title" | "subtitle" | "category" | "url" | "venue" | "city"> & {
  /** every date still to come, for "Dates and tickets" in the preview */
  dates: EventDate[];
};

/** One line of "Dates and tickets". */
export interface EventDate {
  date: IsoDate;
  time?: string;
  /** the last day, when it isn't the first one (an exhibition) */
  end?: IsoDate;
  status: SessionStatus;
  /** none when there is nothing to buy: sold out or cancelled; the same for `ticketUrl` */
  prices?: { label: string; amount: number }[];
  ticketUrl?: string;
}

/** `sessions`: the dates still to come, at least one (never past events); the card starts at the first. */
export function eventCardData(event: Event, sessions: Session[]): EventCardData {
  const { id, image, date, time, moreDates, soldOut, price, tags, artist } = toCellEvent({ ...event, sessions } as Event);
  return { id, image, date, time, moreDates, soldOut, price, tags, artist, dates: sessions.map(eventDate) };
}

function eventDate({ date, time, end, status, prices, ticketUrl }: Session): EventDate {
  const lastDay = end?.slice(0, 10);
  return {
    date,
    ...(time && { time }),
    ...(lastDay && lastDay !== date && { end: lastDay }),
    status,
    ...(status !== "sold_out" &&
      status !== "cancelled" && {
        ...(prices && { prices: prices.map(({ label, amount }) => ({ label, amount })) }),
        ...(ticketUrl && { ticketUrl }),
      }),
  };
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
