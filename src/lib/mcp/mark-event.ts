// The MCP tool mark_event (feature 005, M11): the heart and the seen corner of the site's card, in words.
import { z } from "zod";
import { getMarks, setInterested, setSeen } from "@/lib/marks/marks";
import type { IsoDate } from "@/types/events-entities";
import { languageInput } from "./common";
import { marksOf } from "./event-marks";
import { findUpcomingEvent } from "./get-event";

export const markEventInput = z.object({
  id: z.string().max(200).describe("Event id from search_events, e.g. 'ab:12345'."),
  mark: z
    .enum(["interested", "seen"])
    .describe(
      "'interested': the user wants to remember this event (this date only). 'seen': the user has looked at this event " +
        "here and it is no longer new to them, not that they attended it (covers every date of the show).",
    ),
  on: z.boolean().default(true).describe("true (default) sets the mark, false takes it off."),
  language: languageInput,
});

export type MarkEventArgs = z.output<typeof markEventInput>;

export async function markEvent({ id, mark, on, language }: MarkEventArgs, userId: string, today?: IsoDate) {
  const event = await findUpcomingEvent(id, language, today);
  let changed = [event.id];
  if (mark === "seen") changed = await setSeen(userId, event.id, on);
  else await setInterested(userId, event.id, on);
  return {
    id: event.id,
    title: event.title,
    marks: marksOf(event, await getMarks(userId)),
    changed, // "seen" also changes the other dates of the show, which can be events of their own
  };
}
