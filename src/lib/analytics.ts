// The only code that talks to Umami (task 034): visitor statistics. Never send an e-mail, a user id or a token.

/**
 * The only data an event may hold. Umami stores it exactly as we send it, so nothing here may say who the visitor is
 * (CLAUDE.md, "# ANALYTICS"): think twice before adding a field.
 */
export const EVENT_FIELDS = [
  "event", "venue", "place", "soldOut", "artist", "tag", // what was clicked
  "on", "loggedIn", "via", "source", "direction", "list", "added", "count", "active", "type", "answer", "from", "to", // how
  "q", "category", "when", "show", "sort", "perPage", // the search and the filters (with venue and tag)
] as const;

type EventData = Partial<Record<(typeof EVENT_FIELDS)[number], string | number | boolean>>;

/**
 * An e-mail address, also an unfinished one ("jane@exam": the search is sent after a pause in the typing) or one
 * copied from a URL ("jane%40…").
 */
const EMAIL = /[^\s@]+(?:@|%40)\S*/gi;

/** Drops the fields that aren't on the list and removes e-mail addresses from the values. */
function anonymous(data: EventData): EventData {
  return Object.fromEntries(
    Object.entries(data)
      .filter(([key]) => (EVENT_FIELDS as readonly string[]).includes(key))
      .map(([key, value]) => [key, typeof value === "string" ? value.replace(EMAIL, "[e-mail]") : value]),
  );
}

/** Records an event. Does nothing without the tracker (dev, ad blocker): the site must work the same. */
export function track(name: string, data?: EventData) {
  window.umami?.track(name, data && anonymous(data));
}

/**
 * Records the click on a [data-track] element (or on something inside it), with its data-track-… attributes as data:
 * data-track-venue="ab" → dataset.trackVenue → { venue: "ab" }. Called by click-analytics.tsx.
 */
export function trackClick(target: Element) {
  const el = target.closest<HTMLElement>("[data-track]");
  if (!el) return;
  const { track: name, ...rest } = el.dataset;
  const data = Object.entries(rest).flatMap(([key, value]) =>
    key.startsWith("track") && value ? [[key[5].toLowerCase() + key.slice(6), value]] : [],
  );
  track(name!, Object.fromEntries(data));
}
