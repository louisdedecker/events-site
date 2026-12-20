import { eventCategory } from "@/db/schema";
import type { EventCategory, IsoDate } from "@/types/events-entities";
import { WHEN_OPTIONS, type When } from "./date-range";
import { DEFAULT_PER_PAGE, PER_PAGE_OPTIONS, type PerPage } from "./per-page";
import { DEFAULT_SHOW, SHOW_OPTIONS, type Show } from "@/lib/marks/filter-by-show";
import { DEFAULT_SORT, SORT_OPTIONS, type Sort } from "@/lib/marks/sort-events";

/** Lowercase + keep [a-z0-9-] only (the venue-code alphabet). Empty → undefined. "AB" → "ab", "../x" → "x". */
export function sanitize(value: string | null): string | undefined {
  const clean = value?.toLowerCase().replace(/[^a-z0-9-]/g, "");
  return clean || undefined;
}

/** `language` (or its alias `languages`, like the n8n endpoint): a 2-letter code, otherwise "en". */
export function parseLanguage(params: URLSearchParams): string {
  const language = sanitize(params.get("language") ?? params.get("languages"));
  return language && /^[a-z]{2}$/.test(language) ? language : "en";
}

/** `category`: one of the enum values (case-insensitive), otherwise undefined (= all categories). Task 011. */
export function parseCategory(params: URLSearchParams): EventCategory | undefined {
  const value = sanitize(params.get("category"));
  // eventCategory.enumValues: the list Drizzle already knows from schema.ts, so the categories aren't repeated here
  return value && (eventCategory.enumValues as readonly string[]).includes(value) ? (value as EventCategory) : undefined;
}

/** `q`: free text, trimmed, max 100 characters. Empty → undefined. Task 011. */
export function parseSearch(params: URLSearchParams): string | undefined {
  const q = params.get("q")?.trim().slice(0, 100);
  return q || undefined;
}

/** `tag` (the website's tag filter, 2026-12-16): free text, trimmed, max 50 characters. Empty → undefined. */
export function parseTag(params: URLSearchParams): string | undefined {
  const tag = params.get("tag")?.trim().slice(0, 50);
  return tag || undefined;
}

export { DEFAULT_PER_PAGE, PER_PAGE_OPTIONS, type PerPage } from "./per-page";

/** `per_page`: 25, 100, 200 or "all"; anything else → DEFAULT_PER_PAGE. Task 012. */
export function parsePerPage(params: URLSearchParams): PerPage {
  const value = params.get("per_page")?.trim().toLowerCase();
  return (PER_PAGE_OPTIONS as readonly string[]).includes(value ?? "") ? (value as PerPage) : DEFAULT_PER_PAGE;
}

/** `page`: a whole number ≥ 1, otherwise 1. Not clamped to the last page here: paginate() does that. Task 012. */
export function parsePage(params: URLSearchParams): number {
  const page = Number(params.get("page"));
  return Number.isInteger(page) && page >= 1 ? page : 1;
}

/** `when`: "today", "week" or "month" (case-insensitive); anything else → undefined (= all time). Task 021 ("today": task 023). */
export function parseWhen(params: URLSearchParams): When | undefined {
  const value = sanitize(params.get("when"));
  return (WHEN_OPTIONS as readonly string[]).includes(value ?? "") ? (value as When) : undefined;
}

/**
 * `from` / `to` (GET /api/events): a calendar day "YYYY-MM-DD", e.g. "2026-12-24". Anything else, including a day
 * that doesn't exist ("2026-02-30"), → undefined (= no limit on that side).
 */
export function parseDate(params: URLSearchParams, name: "from" | "to"): IsoDate | undefined {
  const value = params.get(name)?.trim() ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  // Date.UTC rolls "2026-02-30" over to March 2: the round trip only gives the same string back for a real day
  const [y, m, d] = value.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10) === value ? value : undefined;
}

/** `show` (logged-in users, task 028): all / new / seen / interested / liked / disliked; anything else → "all". */
export function parseShow(params: URLSearchParams): Show {
  const value = sanitize(params.get("show"));
  return (SHOW_OPTIONS as readonly string[]).includes(value ?? "") ? (value as Show) : DEFAULT_SHOW;
}

/** `sort` (logged-in users, feature 004): "date" or "for-you"; anything else → "for-you". */
export function parseSort(params: URLSearchParams): Sort {
  const value = sanitize(params.get("sort"));
  return (SORT_OPTIONS as readonly string[]).includes(value ?? "") ? (value as Sort) : DEFAULT_SORT;
}
