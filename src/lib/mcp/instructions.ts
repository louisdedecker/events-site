// The server's `instructions`: the text a host shows the model once, when it connects (task 030). It names the
// venues and cities, so the model knows that "anything at Reflektor?" is a question for this server.

/** `venues` come from getVenues(); an empty list (database down) leaves the venues out. */
export function buildInstructions(venues: { name: string; city: string }[]): string {
  // "Antwerp: AFAS Dome, Trix; Brussels: Botanique"
  const list = [...Map.groupBy(venues, (v) => v.city)]
    .map(([city, vs]) => `${city}: ${vs.map((v) => v.name).join(", ")}`)
    .join("; ");
  return (
    "bel-events: upcoming cultural events (concerts, movies, theatre, exhibitions…) scraped from venues' " +
    `websites in Belgium. ${list && `Venues: ${list}. `}Read-only. Typical flow: search_events → get_event. ` +
    "Give the user the event's url so they can check it and buy tickets on the venue's site. " +
    // format hints (task 031): MCP Apps hosts show the results as cards; the others get a consistent list
    "If the host shows search_events / get_event results as event cards, don't repeat every event: comment on " +
    "them (highlights, sold out, what fits the request). Otherwise list each event on one line as: " +
    "**title** · date and time · venue (city) · url."
  );
}
