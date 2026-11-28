// The date filter "today" / "this week" / "this month" (task 00021, "today": task 00023). Pure functions on "YYYY-MM-DD" strings: no Date
// arithmetic in the local time zone of the server (Coolify runs in UTC, the venues are in Belgium).
import type { Event, IsoDate } from "@/types/events-entities";

/** Allowed values of `when` (empty / missing = all time). */
export const WHEN_OPTIONS = ["today", "week", "month"] as const;
export type When = (typeof WHEN_OPTIONS)[number];

/** The venues' time zone: "today" is today in Belgium, also when the server runs in UTC. */
const TIME_ZONE = "Europe/Brussels";

/** Today in Belgium, "YYYY-MM-DD" ("en-CA" formats dates as YYYY-MM-DD). */
export function todayInBelgium(now = new Date()): IsoDate {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(now);
}

/** "2026-11-29" + 2 → "2026-12-01". Computed in UTC, so no daylight-saving surprises. */
function addDays(day: IsoDate, n: number): IsoDate {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * The days covered by `when`, both included:
 * - today: today only
 * - week: today → Sunday of this week (weeks start on Monday, as in Belgium)
 * - month: today → last day of this month
 * From today, not from Monday / the 1st: days already gone aren't interesting.
 */
export function dateRange(when: When, today: IsoDate): { from: IsoDate; to: IsoDate } {
  if (when === "today") return { from: today, to: today };
  if (when === "week") {
    const weekday = new Date(`${today}T00:00:00Z`).getUTCDay(); // 0 = Sunday … 6 = Saturday
    return { from: today, to: addDays(today, (7 - weekday) % 7) };
  }
  // day 0 of next month = last day of this month
  const [y, m] = today.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  return { from: today, to: last };
}

/**
 * Does one of the event's sessions fall in the range? A session runs from `date` to the day of `end` (exhibitions,
 * festivals), so an exhibition that opened last month and still runs this week matches "this week".
 * String comparison works because "YYYY-MM-DD" sorts like the dates it stands for.
 */
export function isInRange(event: Event, { from, to }: { from: IsoDate; to: IsoDate }): boolean {
  return event.sessions.some((s) => {
    const lastDay = s.end ? s.end.slice(0, 10) : s.date;
    return s.date <= to && lastDay >= from;
  });
}
