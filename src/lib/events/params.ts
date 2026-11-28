import { eventCategory } from "@/db/schema";
import type { EventCategory } from "@/types/events-entities";
import { WHEN_OPTIONS, type When } from "./date-range";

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

/** `category`: one of the enum values (case-insensitive), otherwise undefined (= all categories). Task 00011. */
export function parseCategory(params: URLSearchParams): EventCategory | undefined {
  const value = sanitize(params.get("category"));
  // eventCategory.enumValues: the list Drizzle already knows from schema.ts, so the categories aren't repeated here
  return value && (eventCategory.enumValues as readonly string[]).includes(value) ? (value as EventCategory) : undefined;
}

/** `q`: free text, trimmed, max 100 characters. Empty → undefined. Task 00011. */
export function parseSearch(params: URLSearchParams): string | undefined {
  const q = params.get("q")?.trim().slice(0, 100);
  return q || undefined;
}

/** Allowed values of `per_page` on /events (task 00012). "all" = no paging. */
export const PER_PAGE_OPTIONS = ["100", "200", "all"] as const;
export type PerPage = (typeof PER_PAGE_OPTIONS)[number];

/** `per_page`: 100, 200 or "all"; anything else → "100" (the default). Task 00012. */
export function parsePerPage(params: URLSearchParams): PerPage {
  const value = params.get("per_page")?.trim().toLowerCase();
  return (PER_PAGE_OPTIONS as readonly string[]).includes(value ?? "") ? (value as PerPage) : "100";
}

/** `page`: a whole number ≥ 1, otherwise 1. Not clamped to the last page here: paginate() does that. Task 00012. */
export function parsePage(params: URLSearchParams): number {
  const page = Number(params.get("page"));
  return Number.isInteger(page) && page >= 1 ? page : 1;
}

/** `when`: "today", "week" or "month" (case-insensitive); anything else → undefined (= all time). Task 00021 ("today": task 00023). */
export function parseWhen(params: URLSearchParams): When | undefined {
  const value = sanitize(params.get("when"));
  return (WHEN_OPTIONS as readonly string[]).includes(value ?? "") ? (value as When) : undefined;
}
