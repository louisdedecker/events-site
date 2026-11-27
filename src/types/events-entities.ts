// COPIED FILE: do not edit here.
// Source: ../20260611 scraper - events - api/documentation/events-documentation/events-entities.ts
// This is the contract between the scrapers and this app. Copy it again whenever the
// scraper project changes it (its schemaVersion changes when the format does).

/**
 * Common output format for every n8n scraper workflow.
 * Source of truth: ./scrape-analysis.md
 *
 * Rule: no empty fields. If a value is unknown, leave the key out —
 * never write "" or []. Readers use `x ?? null`.
 */

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

/** ISO 8601 UTC timestamp, e.g. "2026-11-25T08:00:00.000Z". */
export type IsoUtcDateTime = string;

/**
 * ISO 8601 with timezone offset, e.g. "2026-06-12T19:00:00+02:00",
 * or a plain date "YYYY-MM-DD" when the time is unknown.
 */
export type IsoDateTimeOrDate = string;

/** "YYYY-MM-DD". */
export type IsoDate = string;

/** "HH:MM". */
export type Time = string;

/** ISO 639-1 language code, e.g. "en", "fr", "nl". */
export type LanguageCode = string;

/** ISO 3166-1 alpha-2 country code, e.g. "BE", "JP". */
export type CountryCode = string;

/** Absolute URL. */
export type Url = string;

// ---------------------------------------------------------------------------
// 1. Envelope: one file per scrape run
//    File name: /data/shared/scraped-events-<language>-<source>.json (e.g. scraped-events-fr-ab.json)
//    One file per language scraped (the loop's LANGUAGES, default en, fr, nl) that the site offers; no file for a language it doesn't have.
// ---------------------------------------------------------------------------

export interface ScrapeResult {
  /** Increase when the format changes. */
  schemaVersion: 1;
  /**
   * The venue code: short slug that never changes, lowercase letters, digits and dashes only ([a-z0-9-], no space,
   * no capital): "ab", "trix", "botanique", "cirque-royal", "forest-national", "cinema-galeries".
   * Used in id, in the file name and in the scraper workflow name "scraper - events - <source>".
   */
  source: string;
  /** Display name, e.g. "Ancienne Belgique". */
  sourceName: string;
  /** Listing page that was scraped. */
  sourceUrl: Url;
  /** Categories this source publishes. */
  categories: EventCategory[];
  scrapedAt: IsoUtcDateTime;
  /** Always events.length — a sudden 0 means a broken scraper. */
  count: number;
  events: Event[];
}

// ---------------------------------------------------------------------------
// 2. Event
// ---------------------------------------------------------------------------

export type EventCategory =
  | "concert"
  | "movie"
  | "theatre"
  | "comedy"
  | "dance"
  | "exhibition"
  | "festival"
  | "workshop"
  | "other";

interface EventBase {
  /** "<source>:<native id or slug from the URL>". Stable between runs. */
  id: string;
  /** Decoded text, no HTML. */
  title: string;
  /** E.g. "+ support", "Dernière", a tour name. */
  subtitle?: string;
  /** Canonical detail page. */
  url: Url;
  /** Small version (listing/card image). Omit if the site has only one size. */
  thumbnail?: Url;
  /** Full-size image. */
  image?: Url;
  /** Plain text, whitespace collapsed (~500 chars max when sent to the MCP). */
  description?: string;
  /** Genres or keywords, cleaned, Title Case. */
  tags?: string[];
  /** Language of the event/performance. */
  language?: LanguageCode;
  location: Location;
  /** At least one entry. */
  sessions: [Session, ...Session[]];
}

export interface ConcertEvent extends EventBase {
  category: "concert" | "festival";
  /** No details: performers live in sessions[].participants. */
  details?: never;
}

export interface MovieEvent extends EventBase {
  category: "movie";
  details?: MovieDetails;
}

export interface StageEvent extends EventBase {
  category: "theatre" | "comedy" | "dance";
  details?: StageDetails;
}

export interface ExhibitionEvent extends EventBase {
  category: "exhibition";
  /** Exactly one session: start = first day, end = last day. */
  sessions: [Session];
  details?: ExhibitionDetails;
}

export interface OtherEvent extends EventBase {
  category: "workshop" | "other";
  details?: Record<string, unknown>;
}

/** Discriminated on `category`. */
export type Event =
  | ConcertEvent
  | MovieEvent
  | StageEvent
  | ExhibitionEvent
  | OtherEvent;

// ---------------------------------------------------------------------------
// Location
// ---------------------------------------------------------------------------

export interface Location {
  /** "Ancienne Belgique", "Botanique". */
  venue: string;
  /** One consistent spelling: "Brussels", "Antwerp", … */
  city: string;
  address?: string;
  /** Only if the site provides it. */
  geo?: GeoPoint;
}

export interface GeoPoint {
  lat: number;
  lng: number;
}

// ---------------------------------------------------------------------------
// Sessions: one entry per date, time and room
// ---------------------------------------------------------------------------

export type SessionStatus =
  | "available"
  | "last_tickets"
  | "sold_out"
  | "cancelled"
  | "postponed"
  | "free"
  | "unknown";

export interface Session {
  /** With offset ("+01:00"/"+02:00"); just "YYYY-MM-DD" when `time` is unknown. */
  start: IsoDateTimeOrDate;
  /** Useful for exhibitions and multi-day festivals. */
  end?: IsoDateTimeOrDate;
  /** Copied from `start`, for easy filtering. */
  date: IsoDate;
  /** Omit if unknown. */
  time?: Time;
  /** Concerts only. */
  doors?: Time;
  /** Room or screen. */
  room?: string;
  status: SessionStatus;
  ticketUrl?: Url;
  /** Omit if unknown. */
  prices?: Price[];
  /** Session-specific: "OV", "NL subs", "3D", "IMAX", "Dolby Atmos", "Premiere", "Seated". */
  attributes?: string[];
  /** Who takes part in this session. */
  participants?: Participant[];
}

export interface Price {
  label: string;
  amount: number;
  currency: "EUR";
}

// ---------------------------------------------------------------------------
// Participants
// ---------------------------------------------------------------------------

/** Suggested role values; `role` stays an open string. */
export type KnownParticipantRole =
  // concerts, festivals, club nights
  | "headliner"
  | "support"
  | "dj"
  | "guest"
  // comedy, quiz nights, open mics, shows
  | "host"
  // talks, conferecreances, panels
  | "speaker"
  | "moderator"
  | "panelist"
  // workshops, classes
  | "instructor"
  // guided tours, walks
  | "guide"
  // readings, book signings
  | "author"
  // sports
  | "home"
  | "away";

/** Known roles get autocomplete; any other string is still accepted. */
export type ParticipantRole = KnownParticipantRole | (string & {});

export interface Participant {
  /** Artist, band, comedian, DJ, company, speaker, guide, team… */
  name: string;
  role?: ParticipantRole;
  /** Slot time (stage time, talk slot), if known. */
  time?: Time;
  /** Where within the venue: festival stage, conference track, museum wing. */
  area?: string;
}

// ---------------------------------------------------------------------------
// 3. details: depends on category (all optional)
// ---------------------------------------------------------------------------

export interface MovieDetails {
  originalTitle?: string;
  directors?: string[];
  cast?: string[];
  year?: number;
  /** Minutes. */
  duration?: number;
  countries?: CountryCode[];
  /** Languages spoken in the film itself. OV/subs/3D go in sessions[].attributes. */
  languages?: LanguageCode[];
  ageRating?: string;
  imdbId?: string;
}

export interface StageDetails {
  company?: string;
  creators?: string[];
  /** Minutes. */
  duration?: number;
  subtitles?: LanguageCode[];
}

export interface ExhibitionDetails {
  artists?: string[];
  /** Free text, e.g. "Tue–Sun 10:00–18:00". */
  openingHours?: string;
}

// ---------------------------------------------------------------------------
// 5. Flat view for the MCP tool / agent: one row per session
//    date | time | category | title | location | tags | status | url
// ---------------------------------------------------------------------------

export interface FlatEventRow {
  /** session.date */
  date: IsoDate;
  /** session.time */
  time?: Time;
  /** event.category */
  category: EventCategory;
  /** event.title + " (" + session.attributes.join(", ") + ")" when attributes exist. */
  title: string;
  /** "room / venue / city", missing parts left out. */
  location: string;
  /** event.tags joined with ", ". */
  tags?: string;
  /** session.status */
  status: SessionStatus;
  /** event.url */
  url: Url;
}

/** Filter parameters accepted by the MCP tool. */
export interface EventQuery {
  category?: EventCategory;
  city?: string;
  dateFrom?: IsoDate;
  dateTo?: IsoDate;
  /** Free-text search. */
  q?: string;
}
