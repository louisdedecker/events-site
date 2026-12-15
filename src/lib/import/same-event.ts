// Duplicates across language files (2026-12-15). The scraper's contract says an event has the same `id` in every
// language file of a venue, but some venues build it from the page's slug, which is translated:
//   trix en: "trix:almost-monday-1"   trix nl: "trix:almost-monday"
//   forest-national en: "…:the-nutcracker-b583f895"   fr: "…:cassenoisette-b583f895"
// Imported as they are, they become two (or three) events in the list. This module recognises "the same event under
// another id": same venue, same image, same session starts, coming from a language file that doesn't have it yet.
// The import then stores it under the id it met first (the en file is read first), as one more translation.
import type { Event } from "@/types/events-entities";

/** What two language versions of one event share: the venue, the image and every session's start. null when the
 *  event has no image: then there is too little to be sure, it keeps its own id. */
export function sameEventKey(venueCode: string, e: Pick<Event, "image" | "thumbnail" | "sessions">): string | null {
  const image = e.image ?? e.thumbnail;
  if (!image) return null;
  return [venueCode, image, ...e.sessions.map((s) => s.start)].join("|");
}

/** Remembers the events of one import, and gives the id an event must be stored under. */
export class SameEventIds {
  private byKey = new Map<string, { id: string; languages: Set<string> }>();
  private ids = new Set<string>();

  /** The id to store `e` (from a `language` file of `venueCode`) under: its own id, or the id of the same event met
   *  in another language file. Not when its own id is already known (the scraper did it right), and not when the
   *  match already has this language (two distinct events of one file that look alike stay two). */
  idFor(venueCode: string, language: string, e: Event): string {
    const key = sameEventKey(venueCode, e);
    const match = key && !this.ids.has(e.id) ? this.byKey.get(key) : undefined;
    const id = match && !match.languages.has(language) ? match.id : e.id;

    this.ids.add(id);
    if (key) {
      const entry = this.byKey.get(key) ?? { id, languages: new Set<string>() };
      if (entry.id === id) entry.languages.add(language);
      this.byKey.set(key, entry);
    }
    return id;
  }
}
