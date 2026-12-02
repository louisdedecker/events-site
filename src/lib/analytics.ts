// The only code that talks to Umami (task 034): visitor statistics. Never send an e-mail, a user id or a token.

/** Records an event. Does nothing without the tracker (dev, ad blocker): the site must work the same. */
export function track(name: string, data?: Record<string, string | number | boolean>) {
  window.umami?.track(name, data);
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
