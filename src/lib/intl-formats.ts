// Reusable Intl formatters (code review, task 032; rule `js-cache-function-results`).
// `new Intl.DateTimeFormat(...)` is slow to build (it loads the locale's data) but fast to use. The list rendered one
// per card (up to 888 cards with "all"), the overlay one per session: now each (language, style) pair is built once
// per server process and reused. Safe as module state: a formatter holds no request or user data.
//
// Every date here is "YYYY-MM-DD" shown at noon UTC (timeZone "UTC"), so the day never shifts with the server's
// time zone: see utcNoon() below.

const DATE_STYLES = {
  /** card: "Sat 28 Nov" */
  short: { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" },
  /** overlay header and sessions: "Saturday, 28 November 2026" */
  long: { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" },
  /** overlay header, several dates: formatRange() → "28 November – 3 December 2026" */
  range: { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>;

export type DateStyle = keyof typeof DATE_STYLES;

// a few languages × a few styles; the cap only guards against odd language values filling the map
const MAX_ENTRIES = 100;
const dateFormats = new Map<string, Intl.DateTimeFormat>();
const moneyFormats = new Map<string, Intl.NumberFormat>();

function cached<T>(map: Map<string, T>, key: string, create: () => T): T {
  let value = map.get(key);
  if (!value) {
    value = create();
    if (map.size < MAX_ENTRIES) map.set(key, value);
  }
  return value;
}

/** dateFormat("fr", "long").format(utcNoon("2026-11-28")) → "samedi 28 novembre 2026" (Belgian locale: fr-BE). */
export function dateFormat(language: string, style: DateStyle): Intl.DateTimeFormat {
  return cached(dateFormats, `${language}|${style}`, () => new Intl.DateTimeFormat(`${language}-BE`, DATE_STYLES[style]));
}

/** moneyFormat("en").format(25) → "€25.00". */
export function moneyFormat(language: string): Intl.NumberFormat {
  return cached(moneyFormats, language, () => new Intl.NumberFormat(`${language}-BE`, { style: "currency", currency: "EUR" }));
}

/** "YYYY-MM-DD" → that day at noon UTC, so the day never shifts with the time zone. */
export const utcNoon = (date: string) => new Date(`${date}T12:00:00Z`);
