# 00004 - REST API: database schema (and its documentation)

> **Status: done on 2026-11-28.** Migration `drizzle/0000_initial_schema.sql`, reference doc
> `documentation/database/schema.md`.

## High-level overview

Turn the scraped JSON structure (`ScrapeResult` → `Event` → `Session` → …) into PostgreSQL tables, write them as a
Drizzle schema, generate the first migration, and write `documentation/database/schema.md`, the reference document
`CLAUDE.md` asks for. It explains each table and how it maps to the JSON.

The main design problem: **the same event exists in up to 3 files** (en / fr / nl), with the **same `id`**. Some
fields are the same in every language (date, venue, image…) and some are translated (title, description, url, tags).
So we split the language-independent and language-dependent fields into two tables:

```
venues 1───* events 1───* event_translations   (one row per language: title, description, url, tags…)
   │            │
   │            └──────* sessions              (dates, status, tickets, prices, participants)
   │
   └──────* scrape_files                        (one row per imported JSON file: freshness, counts)
```

Later, the website adds `users`, `event_reactions` (like / dislike) and `event_attendance`. They point to
`events.id`, and that's why `id` must stay stable and events are **never deleted** by the import, only marked as
gone (see `last_seen_at`).

---

## Table by table

### `venues`: one row per venue code

| Column | Type | From JSON | Notes |
|---|---|---|---|
| `code` | `text` **PK** | `source` | `ab`, `forest-national`… |
| `name` | `text` | `sourceName` | |
| `source_url` | `text` | `sourceUrl` | |
| `categories` | `text[]` | `categories` | PostgreSQL arrays: one column holding a list. **Changed afterwards to `event_category[]`** (migration `0001`, see `documentation/database/schema.md`) |
| `updated_at` | `timestamptz` | – | |

### `scrape_files`: one row per (venue, language) file

Answers "is the data fresh?" without reading the disk.

| Column | Type | From JSON |
|---|---|---|
| `venue_code` | `text` FK → venues | file name |
| `language` | `char(2)` | file name |
| `scraped_at` | `timestamptz` | `scrapedAt` |
| `event_count` | `integer` | `count` |
| `schema_version` | `integer` | `schemaVersion` |
| `imported_at` | `timestamptz` | – |
| **PK** `(venue_code, language)` | | |

### `events`: language-independent part of an event

| Column | Type | From JSON | Notes |
|---|---|---|---|
| `id` | `text` **PK** | `id` | `ab:some-slug`, stable across runs and languages |
| `venue_code` | `text` FK → venues | `source` | |
| `category` | enum `event_category` | `category` | `concert`, `movie`, … |
| `location_venue` | `text` | `location.venue` | can differ from the venue name |
| `city` | `text` | `location.city` | |
| `address` | `text` null | `location.address` | |
| `lat`, `lng` | `double precision` null | `location.geo` | |
| `image`, `thumbnail` | `text` null | `image`, `thumbnail` | |
| `performance_language` | `text` null | `language` | the language **of the show**, not of the file |
| `details` | `jsonb` null | `details` | shape depends on category, so JSONB |
| `first_start` | `timestamptz` null | min `sessions[].start` | stored so we can sort and filter with an index |
| `last_date` | `date` | max `sessions[].date` / `end` | to hide past events cheaply |
| `first_seen_at` | `timestamptz` | – | when the import first saw it |
| `last_seen_at` | `timestamptz` | – | updated on every import. Older than the last import → the event left the site |

### `event_translations`: language-dependent part

| Column | Type | From JSON |
|---|---|---|
| `event_id` | `text` FK → events (on delete cascade) | `id` |
| `language` | `char(2)` | file name |
| `title` | `text` | `title` |
| `subtitle` | `text` null | `subtitle` |
| `description` | `text` null | `description` |
| `url` | `text` | `url` |
| `tags` | `text[]` null | `tags` |
| **PK** `(event_id, language)` | | |

### `sessions`: one row per date / time / room

| Column | Type | From JSON | Notes |
|---|---|---|---|
| `id` | `bigint` identity **PK** | – | sessions have no id in the JSON |
| `event_id` | `text` FK → events (cascade) | | |
| `position` | `integer` | array index | keeps the original order |
| `start_raw` | `text` | `start` | the original value (offset included), returned as-is by `GET` |
| `start_at` | `timestamptz` null | `start` | null when `start` is a plain date |
| `date` | `date` | `date` | always present |
| `end_raw` | `text` null | `end` | the original value, so `GET` can return it unchanged |
| `end_at` / `end_date` | `timestamptz` / `date` null | `end` | |
| `time`, `doors` | `time` null | `time`, `doors` | |
| `room` | `text` null | `room` | |
| `status` | enum `session_status` | `status` | |
| `ticket_url` | `text` null | `ticketUrl` | |
| `prices` | `jsonb` null | `prices` | `[{label, amount, currency}]` |
| `attributes` | `text[]` null | `attributes` | |
| `participants` | `jsonb` null | `participants` | `[{name, role, time, area}]` |

Sessions are taken from **one** language file per event (priority `en` → `fr` → `nl`), so they aren't duplicated 3
times.

Why keep `start_raw` / `end_raw` next to `start_at` / `end_at`? A `timestamptz` stores an instant and returns it in
UTC: the `+01:00` written by the scraper is lost. `GET /api/events` (task 00006) must return the same JSON as the n8n
endpoint, so it returns the raw strings; the typed columns are for sorting and filtering.

### Why JSONB for `prices`, `participants`, `details`?

**Normalising** means giving each list its own table (a `prices` table, a `participants` table…). It's the "pure"
relational way, but it means more tables, more joins and a more complex import for data we only **display**.
**JSONB** stores the JSON as-is, still queryable (`participants @> '[{"name":"Lorde"}]'`) and indexable (GIN index).
Rule of thumb: use a real table when you need to **join on it, constrain it or update parts of it**. Use JSONB
for nested data you read as a whole. If the website later needs an "artist" page, we'll move participants into
their own table.

### Indexes

| Index | Why |
|---|---|
| `events (venue_code)` | filter by venue |
| `events (first_start)` | sort by date |
| `events (last_date)` | "upcoming only" filter |
| `sessions (event_id)` | load an event's sessions |
| `sessions (date)` | filter by day |

Primary keys and unique constraints get an index automatically.

---

## Drizzle schema (`src/db/schema.ts`), sample

```ts
import {
  pgTable, pgEnum, text, char, integer, bigint, timestamp, date, time,
  doublePrecision, jsonb, primaryKey, index,
} from "drizzle-orm/pg-core";
import type { Participant, Price } from "@/types/events-entities";

export const eventCategory = pgEnum("event_category", [
  "concert", "movie", "theatre", "comedy", "dance", "exhibition", "festival", "workshop", "other",
]);
export const sessionStatus = pgEnum("session_status", [
  "available", "last_tickets", "sold_out", "cancelled", "postponed", "free", "unknown",
]);

export const venues = pgTable("venues", {
  code: text("code").primaryKey(),
  name: text("name").notNull(),
  sourceUrl: text("source_url").notNull(),
  categories: text("categories").array().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const scrapeFiles = pgTable("scrape_files", {
  venueCode: text("venue_code").notNull().references(() => venues.code),
  language: char("language", { length: 2 }).notNull(),
  scrapedAt: timestamp("scraped_at", { withTimezone: true }).notNull(),
  eventCount: integer("event_count").notNull(),
  schemaVersion: integer("schema_version").notNull(),
  importedAt: timestamp("imported_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.venueCode, t.language] })]);

export const events = pgTable("events", {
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
}, (t) => [
  index("events_venue_idx").on(t.venueCode),
  index("events_first_start_idx").on(t.firstStart),
  index("events_last_date_idx").on(t.lastDate),
]);

export const eventTranslations = pgTable("event_translations", {
  eventId: text("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
  language: char("language", { length: 2 }).notNull(),
  title: text("title").notNull(),
  subtitle: text("subtitle"),
  description: text("description"),
  url: text("url").notNull(),
  tags: text("tags").array(),
}, (t) => [primaryKey({ columns: [t.eventId, t.language] })]);

export const sessions = pgTable("sessions", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  eventId: text("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
  startRaw: text("start_raw").notNull(),
  startAt: timestamp("start_at", { withTimezone: true }),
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
}, (t) => [
  index("sessions_event_idx").on(t.eventId),
  index("sessions_date_idx").on(t.date),
]);
```

Then `npm run db:generate`, **read the generated SQL** (it's a good way to learn `CREATE TABLE` syntax), and
`npm run db:migrate`.

For comparison, the SQL Drizzle generates for `event_translations` looks like:

```sql
CREATE TABLE "event_translations" (
  "event_id" text NOT NULL REFERENCES "events"("id") ON DELETE CASCADE,
  "language" char(2) NOT NULL,
  "title" text NOT NULL,
  "subtitle" text,
  "description" text,
  "url" text NOT NULL,
  "tags" text[],
  PRIMARY KEY ("event_id", "language")
);
```

## Deliverable: `documentation/database/schema.md`

Content: the diagram above, one table per database table (column, type, JSON source, notes), the reasons (why two
tables per event, why JSONB, why we never delete events), and 3–4 example queries, e.g.:

```sql
-- upcoming concerts in Brussels, in French, with their first date
SELECT e.id, t.title, e.first_start
FROM events e
JOIN event_translations t ON t.event_id = e.id AND t.language = 'fr'
WHERE e.category = 'concert' AND e.city = 'Brussels' AND e.last_date >= current_date
ORDER BY e.first_start;
```

## Done when

- [x] `src/db/schema.ts` written, migration generated, committed and applied
- [x] `\dt` in `psql` shows the 5 tables
- [x] `documentation/database/schema.md` written
