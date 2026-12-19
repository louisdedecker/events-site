// Which event is this? (2026-12-19) An event keeps the id it got the first time we saw it: the users' marks point to it.
// The scraper's contract says its ids are stable, and they are for venues with a number (AB, Botanique, OM…). Others
// build the id from the page's address, which is translated and can change:
//   trix en: "trix:almost-monday-1"   trix nl: "trix:almost-monday"
//   forest-national en: "…:the-nutcracker-b583f895"   fr: "…:cassenoisette-b583f895"
// So the scraper's ids are only names of an event: the table event_source_ids remembers every one we met and its event.
// An id we know → its event, always. An id we don't know → we look for the event it could be another name of
// (keysOf below); none → a new event, with that id.
// Pure code, no database: event-ids-store.ts loads and saves it.
import type { Event } from "@/types/events-entities";

/** What is compared between two versions of an event. */
export interface EventFacts {
  venueCode: string;
  /** image, else thumbnail */
  image: string | null;
  sessions: { start: string; date: string }[];
}
export interface TextFacts {
  language: string;
  title: string;
  url: string;
}

/** "Het Zwanenmeer!" → "hetzwanenmeer": letters and digits only, no accents. */
const plainTitle = (title: string) =>
  title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[^\p{L}\p{N}]/gu, "");

/**
 * The ways to recognise an event, the surest first. Always the same venue, and the same first day (an event moved to
 * another day is a new one).
 * - the same page (address) in the same language
 * - the same title
 * - the same image and session starts: only for a translation (the event isn't known in this language yet), because
 *   two nights of a festival can share their image
 */
function keysOf(e: EventFacts, text: TextFacts) {
  const day = e.sessions[0]?.date;
  const title = plainTitle(text.title);
  return {
    page: ["page", e.venueCode, text.language, text.url, day].join("|"),
    title: title && ["title", e.venueCode, title, day].join("|"),
    image: e.image && ["image", e.venueCode, e.image, ...e.sessions.map((s) => s.start)].join("|"),
  };
}

export class EventIds {
  private eventOf = new Map<string, string>(); // scraper id → event id
  private namesOf = new Map<string, Set<string>>(); // event id → its scraper ids
  private languagesOf = new Map<string, Set<string>>(); // event id → the languages it is known in
  private byKey = new Map<string, Set<string>>(); // key (keysOf) → event ids
  /** The scraper ids linked to an event since the load: what event-ids-store.ts has to save. */
  readonly added = new Map<string, string>();

  /** A scraper id from the table. */
  addName(sourceId: string, eventId: string) {
    this.eventOf.set(sourceId, eventId);
    add(this.namesOf, eventId, sourceId);
  }

  /** What an event looks like in one language (from the database, or from today's files). */
  addFacts(eventId: string, e: EventFacts, text: TextFacts) {
    add(this.languagesOf, eventId, text.language);
    for (const key of Object.values(keysOf(e, text))) if (key) add(this.byKey, key, eventId);
  }

  /** The id to store `e` (from a `language` file of `venueCode`) under. `idsInFile`: every scraper id of that file. */
  idFor(venueCode: string, language: string, e: Event, idsInFile: ReadonlySet<string>): string {
    const facts = { venueCode, image: e.image ?? e.thumbnail ?? null, sessions: e.sessions };
    const text = { language, title: e.title, url: e.url };
    let id = this.eventOf.get(e.id);
    // One file lists two pages we took for one event: they are two. The other page keeps it, this one becomes its own
    if (id !== undefined && this.ownerIn(id, idsInFile) !== e.id) id = e.id;
    id ??= this.findMatch(keysOf(facts, text), language, idsInFile) ?? e.id;

    if (this.eventOf.get(e.id) !== id) {
      const before = this.eventOf.get(e.id);
      if (before !== undefined) this.namesOf.get(before)?.delete(e.id);
      this.addName(e.id, id);
      this.added.set(e.id, id);
    }
    this.addFacts(id, facts, text);
    return id;
  }

  /** The scraper id that stands for this event in a file (the event's own id first); undefined: not in the file. */
  private ownerIn(eventId: string, idsInFile: ReadonlySet<string>): string | undefined {
    if (idsInFile.has(eventId)) return eventId;
    for (const name of this.namesOf.get(eventId) ?? []) if (idsInFile.has(name)) return name;
    return undefined;
  }

  private findMatch(keys: ReturnType<typeof keysOf>, language: string, idsInFile: ReadonlySet<string>) {
    for (const [kind, key] of Object.entries(keys)) {
      const candidates = [...((key && this.byKey.get(key)) || [])].filter(
        (id) =>
          this.ownerIn(id, idsInFile) === undefined && // in this file under another id: another event
          (kind !== "image" || !this.languagesOf.get(id)?.has(language)),
      );
      if (candidates.length === 1) return candidates[0]; // several: no way to tell which, try the next key
    }
    return undefined;
  }
}

function add(map: Map<string, Set<string>>, key: string, value: string) {
  const set = map.get(key);
  if (set) set.add(value);
  else map.set(key, new Set([value]));
}
