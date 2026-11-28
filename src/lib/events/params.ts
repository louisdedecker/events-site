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
