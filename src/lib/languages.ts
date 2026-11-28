/** Language fallback order, used by the import (which file provides the sessions) and by GET /api/events. */
export const FALLBACK_LANGUAGES: readonly string[] = ["en", "fr", "nl"];

/** Requested language first, then the fallbacks, without duplicates: languageOrder("fr") → ["fr", "en", "nl"]. */
export function languageOrder(language: string): string[] {
  return [language, ...FALLBACK_LANGUAGES.filter((l) => l !== language)];
}
