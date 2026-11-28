// Drizzle schema: one `pgTable(...)` per database table (task 00004, reference: documentation/database/schema.md).
// `npm run db:generate` compares this file with the previous migrations and writes the difference as SQL in ./drizzle.
import {
  bigint,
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

/** The language-independent part of an event. Never deleted by the import (users will like / attend them). */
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
