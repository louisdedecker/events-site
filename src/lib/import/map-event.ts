// Pure functions (no database, no files): one JSON event → the rows of task 00004's tables. Unit tested.
import { eventCategory, sessionStatus } from "@/db/schema";
import type { Event, EventCategory } from "@/types/events-entities";

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DATE_PREFIX = /^\d{4}-\d{2}-\d{2}/;

/** "2026-12-01T20:00:00+01:00" → Date; "2026-12-01" (no time known) → null. */
export function toTimestamp(value?: string): Date | null {
  if (!value || DATE_ONLY.test(value)) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

const CATEGORIES: readonly string[] = eventCategory.enumValues;
const STATUSES: readonly string[] = sessionStatus.enumValues;

/**
 * A venue's categories (file envelope), without the values the event_category enum doesn't know: the database
 * would refuse them and roll back the whole import. Unknown values are dropped, like unknown events are skipped.
 */
export function knownCategories(categories?: readonly string[]): EventCategory[] {
  return (categories ?? []).filter((c): c is EventCategory => CATEGORIES.includes(c));
}

/**
 * Why an event can't be stored, or null when it's fine. One bad event is skipped instead of failing the whole
 * import (the database would reject it: NOT NULL column, unknown enum value… and roll everything back).
 */
export function invalidReason(e: Partial<Event>): string | null {
  if (typeof e.id !== "string" || !e.id) return "missing id";
  if (typeof e.title !== "string" || !e.title) return "missing title";
  if (typeof e.url !== "string" || !e.url) return "missing url";
  if (!CATEGORIES.includes(e.category as string)) return `unknown category "${String(e.category)}"`;
  if (!e.location || typeof e.location.venue !== "string" || typeof e.location.city !== "string") return "missing location";
  if (!Array.isArray(e.sessions) || e.sessions.length === 0) return "no sessions";
  for (const s of e.sessions) {
    if (typeof s?.start !== "string" || !DATE_PREFIX.test(s.date ?? "")) return "session without start / date";
    if (!STATUSES.includes(s.status)) return `unknown session status "${String(s.status)}"`;
  }
  return null;
}

/** Maps one (valid) event of a <language> file of <venueCode> to rows. `now` = this import's timestamp. */
export function mapEvent(e: Event, venueCode: string, language: string, now: Date) {
  const starts = e.sessions.map((s) => toTimestamp(s.start)).filter((d): d is Date => d !== null);
  // Last day the event is on: the latest session end, or date when there is no end. "YYYY-MM-DD" strings sort correctly.
  const lastDate = e.sessions
    .map((s) => (s.end ?? s.date).slice(0, 10))
    .sort()
    .at(-1)!;

  return {
    event: {
      id: e.id,
      venueCode,
      category: e.category,
      locationVenue: e.location.venue,
      city: e.location.city,
      address: e.location.address ?? null,
      lat: e.location.geo?.lat ?? null,
      lng: e.location.geo?.lng ?? null,
      image: e.image ?? null,
      thumbnail: e.thumbnail ?? null,
      performanceLanguage: e.language ?? null,
      details: (e.details as Record<string, unknown> | undefined) ?? null,
      firstStart: starts.length ? new Date(Math.min(...starts.map(Number))) : null,
      lastDate,
      lastSeenAt: now,
    },
    translation: {
      eventId: e.id,
      language,
      title: e.title,
      subtitle: e.subtitle ?? null,
      description: e.description ?? null,
      url: e.url,
      tags: e.tags ?? null,
    },
    // `?? null` everywhere: the JSON leaves unknown keys out (never ""), in the database "unknown" is NULL.
    sessions: e.sessions.map((s, position) => ({
      eventId: e.id,
      position,
      startRaw: s.start,
      startAt: toTimestamp(s.start),
      date: s.date,
      endRaw: s.end ?? null,
      endAt: toTimestamp(s.end),
      endDate: s.end ? s.end.slice(0, 10) : null,
      time: s.time ?? null,
      doors: s.doors ?? null,
      room: s.room ?? null,
      status: s.status,
      ticketUrl: s.ticketUrl ?? null,
      prices: s.prices ?? null,
      attributes: s.attributes ?? null,
      participants: s.participants ?? null,
    })),
  };
}
