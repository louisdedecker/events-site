// Drizzle schema: one `pgTable(...)` per database table (task 004, reference: docs/database/schema.md).
// `npm run db:generate` compares this file with the previous migrations and writes the difference as SQL in ./drizzle.
import {
  bigint,
  boolean,
  char,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  time,
  timestamp,
} from "drizzle-orm/pg-core";
import type { Participant, Price } from "@/types/events-entities";

// PostgreSQL enums: the column only accepts these values (same lists as EventCategory / SessionStatus).
export const eventCategory = pgEnum("event_category", [
  "concert", "movie", "theatre", "comedy", "dance", "exhibition", "festival", "workshop", "other",
]);
export const sessionStatus = pgEnum("session_status", [
  "available", "last_tickets", "sold_out", "cancelled", "postponed", "free", "unknown",
]);

/** One row per venue code (the `source` of a scrape file). */
export const venues = pgTable("venues", {
  code: text("code").primaryKey(),
  name: text("name").notNull(),
  sourceUrl: text("source_url").notNull(),
  categories: eventCategory("categories").array().notNull(), // same enum as events.category
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** One row per imported JSON file (venue × language): is the data fresh? */
export const scrapeFiles = pgTable(
  "scrape_files",
  {
    venueCode: text("venue_code").notNull().references(() => venues.code),
    language: char("language", { length: 2 }).notNull(),
    scrapedAt: timestamp("scraped_at", { withTimezone: true }).notNull(),
    eventCount: integer("event_count").notNull(),
    schemaVersion: integer("schema_version").notNull(),
    importedAt: timestamp("imported_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.venueCode, t.language] })],
);

/** The language-independent part of an event. Never deleted by the import (users will mark them). */
export const events = pgTable(
  "events",
  {
    id: text("id").primaryKey(),
    venueCode: text("venue_code").notNull().references(() => venues.code),
    category: eventCategory("category").notNull(),
    locationVenue: text("location_venue").notNull(),
    city: text("city").notNull(),
    address: text("address"),
    lat: doublePrecision("lat"),
    lng: doublePrecision("lng"),
    image: text("image"),
    thumbnail: text("thumbnail"),
    performanceLanguage: text("performance_language"),
    details: jsonb("details").$type<Record<string, unknown>>(),
    firstStart: timestamp("first_start", { withTimezone: true }),
    lastDate: date("last_date").notNull(),
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("events_venue_idx").on(t.venueCode),
    index("events_first_start_idx").on(t.firstStart),
    index("events_last_date_idx").on(t.lastDate),
  ],
);

/**
 * The scraper's ids of each event: an id, once met, belongs to the same event forever (src/lib/import/event-ids.ts).
 * Some venues build the id from the page's address, which differs per language and can change: without this table the
 * event got a new `events.id` that day, and the users' "seen" marks stayed on the old one.
 */
export const eventSourceIds = pgTable(
  "event_source_ids",
  {
    sourceId: text("source_id").primaryKey(), // as in the scrape file: "trix:kamillas-1"
    eventId: text("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("event_source_ids_event_idx").on(t.eventId)],
);

/** The language-dependent part: one row per (event, language). */
export const eventTranslations = pgTable(
  "event_translations",
  {
    eventId: text("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    language: char("language", { length: 2 }).notNull(),
    title: text("title").notNull(),
    subtitle: text("subtitle"),
    description: text("description"),
    url: text("url").notNull(),
    tags: text("tags").array(),
  },
  (t) => [primaryKey({ columns: [t.eventId, t.language] })],
);

/** One row per date / time / room of an event. */
export const sessions = pgTable(
  "sessions",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    eventId: text("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    startRaw: text("start_raw").notNull(), // original string, offset included: returned as-is by GET /api/events
    startAt: timestamp("start_at", { withTimezone: true }), // null when `start` is a plain date
    date: date("date").notNull(),
    endRaw: text("end_raw"),
    endAt: timestamp("end_at", { withTimezone: true }),
    endDate: date("end_date"),
    time: time("time"),
    doors: time("doors"),
    room: text("room"),
    status: sessionStatus("status").notNull(),
    ticketUrl: text("ticket_url"),
    prices: jsonb("prices").$type<Price[]>(),
    attributes: text("attributes").array(),
    participants: jsonb("participants").$type<Participant[]>(),
  },
  (t) => [index("sessions_event_idx").on(t.eventId), index("sessions_date_idx").on(t.date)],
);

// ─── Login (task 013) ───────────────────────────────────────────────────────────────────────────────────────────────
// The 4 tables Better Auth needs. Better Auth calls them user / session / account / verification; src/lib/auth/server.ts
// maps those names to these tables. Two renames: `sessions` already holds event dates, and `user` is a reserved word
// in PostgreSQL. The JS property names (emailVerified, expiresAt…) are the field names Better Auth expects.
// ids are text: Better Auth generates random string ids itself.

/** One row per person. Created at the first login (no separate sign-up). */
export const users = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(), // required by Better Auth; "" for now (magic link only asks for the e-mail)
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** One row per logged-in browser. The cookie holds `token`; deleting the row logs that browser out. */
export const authSessions = pgTable(
  "auth_sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("auth_sessions_user_idx").on(t.userId)],
);

/** One row per login method of a user (magic link today, Google later). */
export const authAccounts = pgTable(
  "auth_accounts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"), // unused: no passwords on this site
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("auth_accounts_user_idx").on(t.userId)],
);

/** One row per login mail not used yet: `identifier` = "magic-link:<hash of the token>", deleted when used. */
export const authVerifications = pgTable(
  "auth_verifications",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("auth_verifications_identifier_idx").on(t.identifier)],
);

// ─── Marks of a logged-in user (task 028) ──────────────────────────────────────────────────────────────────────────
// Two kinds of marks: "seen" / "interested" are about an EVENT, "like" / "dislike" about an ARTIST. Both tables have
// a composite primary key: "one row per user and event / artist" is a rule of the database, so tapping twice can't
// create two rows, and an upsert (INSERT … ON CONFLICT DO UPDATE) sets the new state.

/** One row per (user, event) the user marked. No row = neither seen nor interested. */
export const userEventMarks = pgTable(
  "user_event_marks",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }), // GDPR delete: marks go too
    // the import never deletes events, so a mark keeps its event; cascade is for a later clean-up of old events
    eventId: text("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    seen: boolean("seen").notNull().default(false),
    interested: boolean("interested").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.eventId] })],
);

export const artistReaction = pgEnum("artist_reaction", ["like", "dislike"]);

/**
 * One row per (user, artist) the user liked or disliked. Artists are not a table: they are the `participants` JSON
 * of `sessions`, so the reaction is stored by NAME and applies to every event of that artist, also future ones.
 * One `reaction` column: like and dislike at the same time is impossible. Clearing the reaction deletes the row.
 */
export const userArtistReactions = pgTable(
  "user_artist_reactions",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    artistKey: text("artist_key").notNull(), // lower(trim(name)): "Pierre De Maere" and "Pierre de Maere" are one artist
    artistName: text("artist_name").notNull(), // as tapped, for display (profile list, later)
    reaction: artistReaction("reaction").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.artistKey] })],
);

// ─── Your artists (feature 004) ───────────────────────────────────────────────────────────────────────────────────────
// The artists a user pasted in their profile. Two tables: a name is stored once, however many users listed it.

/** One row per artist name somebody listed. Not the scraped artists: those are in `sessions.participants`. */
export const artists = pgTable("artists", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  name: text("name").notNull().unique(), // cleaned by cleanArtistName(): "  Angèle " → "angele"
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** One row per (user, artist) of the user's list. */
export const userArtists = pgTable(
  "user_artists",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    artistId: bigint("artist_id", { mode: "number" }).notNull().references(() => artists.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.artistId] })],
);

// ─── Feedback messages (feature 003) ───────────────────────────────────────────────────────────────────────────────
// A visitor's message to the site's owner (venue suggestion, bug, other), read on the admin page.

export const feedbackType = pgEnum("feedback_type", ["venue", "bug", "other"]);
export const feedbackStatus = pgEnum("feedback_status", ["new", "read", "done"]);

/** One row per message sent with the feedback form. Deleted only by the owner (admin page): no bin. */
export const feedbackMessages = pgTable(
  "feedback_messages",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    type: feedbackType("type").notNull(),
    status: feedbackStatus("status").notNull().default("new"),
    venueName: text("venue_name"), // venue suggestions only (required there)
    venueCity: text("venue_city"),
    venueWebsite: text("venue_website"), // stored with https:// in front when the visitor left it out
    message: text("message"), // optional for a venue suggestion, required for the other types
    email: text("email"), // to answer the visitor; optional
    // the sender's account when logged in; "set null": deleting the account keeps the message, without the link
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    language: char("language", { length: 2 }).notNull(), // the page language: en / fr / nl
    userAgent: text("user_agent"), // the browser, to help with bugs; cut to 500 characters
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("feedback_messages_created_at_idx").on(t.createdAt)],
);
