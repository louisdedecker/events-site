import { eventCategory } from "@/db/schema";
import type { EventCategory } from "@/types/events-entities";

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
