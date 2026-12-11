// "Mark all events as seen" / "… as not seen" (task 028, decision 6): which one the button offers.
import type { EventMark } from "./types";

/**
 * True when "mark all as seen" would change nothing: every event of the page is seen, except the interested ones
 * (the button never marks those). Then the button offers the opposite, "mark all as not seen".
 * At least one event must be seen: an empty page, or one with only unseen interested events, is not "all seen".
 */
export function pageAllSeen(marks: EventMark[]): boolean {
  return marks.some((m) => m.seen) && marks.every((m) => m.seen || m.interested);
}
