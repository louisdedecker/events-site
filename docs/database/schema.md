# Database schema

The tables that hold the scraped events, how they map to the scraped JSON, and why they look this way.

- Source of truth in code: `src/db/schema.ts` (Drizzle). Generated SQL: the migrations in `drizzle/`
  (`0000_initial_schema.sql`, `0001_venues_categories_enum.sql`, `0002_auth_tables.sql`, `0003_user_marks.sql`, `0004_rename_attending_to_interested.sql`,
  `0005_feedback_messages.sql`, `0006_event_source_ids.sql`,
  `0007_your_artists.sql`, `0008_artist_reactions_merged.sql`).
- JSON format they come from: `src/types/events-entities.ts` (copied from the scraper project), envelope
  `ScrapeResult` → `Event[]` → `Session[]`.
- Filled by `POST /api/events/fetch` (task 005), read by `GET /api/events` (task 006), the website and the MCP.
- Design decisions: task 004 (`../tasks/004 - ✅ - REST API - database schema.md`).

## Overview

```
venues 1───* events 1───* event_translations   (one row per language: title, description, url, tags…)
   │            │
   │            └──────* sessions              (dates, status, tickets, prices, participants)
   │
   └──────* scrape_files                        (one row per imported JSON file: freshness, counts)
```

| Table | One row per | Primary key | ~Rows |
|---|---|---|---|
| `venues` | venue code (`ab`, `trix`…) | `code` | ~10 |
| `scrape_files` | imported file (venue × language) | `(venue_code, language)` | ~25 |
| `events` | event, language-independent part | `id` | ~1 500 |
| `event_translations` | event × language | `(event_id, language)` | ~4 000 |
| `event_source_ids` | scraper id of an event (an event can have several) | `source_id` | ~1 500 |
| `sessions` | date / time / room of an event | `id` (generated) | ~2 000 |
| `users` | person who logged in at least once | `id` | – |
| `auth_sessions` | logged-in browser (login session, not an event date) | `id` | – |
| `auth_accounts` | login method of a user | `id` | – |
| `auth_verifications` | login mail not used yet | `id` | – |
| `oauth_clients` | AI app that asked to connect | `id` | – |
| `oauth_consents` | user × AI app they allowed | `id` | – |
| `oauth_refresh_tokens` | long-lived token of a connected AI app | `id` | – |
| `oauth_access_tokens` | access token asked without naming `/api/mcp` (rare) | `id` | – |
| `oauth_resources` | what a token gives access to (`/api/mcp`) | `id` | 1 |
| `oauth_client_resources` | AI app × resource it may ask for | `id` | – |
| `oauth_client_assertions` | signed proof of an AI app already used | `id` | – |
| `auth_signing_keys` | key pair that signs the access tokens | `id` | 1 |
| `user_event_marks` | user × event they marked "seen" or "interested" | `(user_id, event_id)` | – |
| `user_artist_reactions` | user × artist they liked or disliked | `(user_id, artist_id)` | – |
| `artists` | artist somebody liked or disliked | `id` (generated) | – |
| `feedback_messages` | message sent with the feedback form (venue, bug, other) | `id` (generated) | – |

Plus five **enums** (types that only accept a fixed list of values):

| Enum | Values |
|---|---|
| `event_category` | `concert`, `movie`, `theatre`, `comedy`, `dance`, `exhibition`, `festival`, `workshop`, `other` |
| `session_status` | `available`, `last_tickets`, `sold_out`, `cancelled`, `postponed`, `free`, `unknown` |
| `artist_reaction` | `like`, `dislike` |
| `feedback_type` | `venue`, `bug`, `other` |
| `feedback_status` | `new`, `read`, `done` |

The 4 login tables (task 013), the 8 AI app tables (feature 005), the 2 marks tables (task 028) and the feedback table (feature 003) are described in
"Login tables", "AI app tables", "Marks tables" and "Feedback table" below.

---

## Why it looks like this

### Two tables per event: `events` + `event_translations`

The scrapers write **one file per venue and per language** (`scraped-events-fr-ab.json`), and the **same event has
the same `id` in every language file**. Some fields are identical in every language (dates, venue, image), others
are translated (title, description, url, tags). Storing the event 3 times would duplicate the shared fields and make
"the same event" 3 rows. So:

- `events`: the shared part, **one row per event**
- `event_translations`: the translated part, **one row per event and language**

`GET /api/events?language=fr` picks the French row, or falls back to `en` → `fr` → `nl` **per event**.

### Events are never deleted

Users will mark events (seen, interested) and like / dislike artists: those rows point to `events.id`. If the import deleted an event when it
left the venue's website, those links would break. So the import only **updates `last_seen_at`**: an event that
wasn't in the latest scrape keeps an old `last_seen_at` and is no longer returned by the API, but stays in the table.

### JSONB for `prices`, `participants`, `details`

Normalising (a `prices` table, a `participants` table…) would mean more tables, joins and a more complex import, for
data we only **display**. `jsonb` stores the JSON as-is and stays queryable (`participants @> '[{"name":"Lorde"}]'`)
and indexable (GIN). Rule of thumb: a real table when you need to **join on it, constrain it or update parts of
it**; JSONB for nested data read as a whole. If the website needs an "artist" page, participants move to their own
table.

### `start_raw` next to `start_at`

A `timestamptz` stores an **instant** and gives it back in UTC: the `+01:00` written by the scraper is lost.
`GET /api/events` must return the same JSON as the n8n endpoint, so it returns the **raw strings**; the typed columns
(`start_at`, `end_at`, `date`) are for sorting and filtering. Same for `end_raw`.

### Sessions from one language only

Sessions are identical in every language file, so the import takes them from **one** file per event (priority
`en` → `fr` → `nl`) instead of storing them 3 times. They have no id in the JSON: on each import an event's sessions
are deleted and re-inserted.

### "No empty fields" → `NULL`

The JSON leaves unknown values **out** (never `""` or `[]`). In the database, unknown = `NULL`. On the way back out,
`NULL` becomes a missing key again.

---

## Tables

Types: `text` = string of any length, `char(2)` = exactly 2 characters, `text[]` = PostgreSQL array (a list in one
column; `event_category[]` = an array whose items must be values of the enum), `timestamptz` = instant with time zone, `date` = day, `time` = time of day, `jsonb` = binary JSON,
**PK** = primary key, **FK** = foreign key (must exist in the other table).

### `venues`

| Column | Type | From JSON | Notes |
|---|---|---|---|
| `code` | `text` **PK** | `source` | `ab`, `forest-national`… |
| `name` | `text` | `sourceName` | "Ancienne Belgique" |
| `source_url` | `text` | `sourceUrl` | listing page that was scraped |
| `categories` | `event_category[]` | `categories` | categories this venue publishes; unknown values are dropped by the import |
| `updated_at` | `timestamptz` | – | last import that touched it |

`categories` uses the same enum as `events.category`, so a typo (`{concrt}`) is refused by the database. Shown as
`{concert,exhibition}` in `psql`, as `["concert","exhibition"]` in Drizzle Studio. Query it with
`WHERE 'concert' = ANY(categories)` or `WHERE categories @> ARRAY['concert']::event_category[]`.

### `scrape_files`

Answers "is the data fresh?" without reading the disk. Also used by `GET` to decide which events are current.

| Column | Type | From JSON | Notes |
|---|---|---|---|
| `venue_code` | `text` FK → `venues` | file name | |
| `language` | `char(2)` | file name | the file's language (not in the envelope) |
| `scraped_at` | `timestamptz` | `scrapedAt` | when n8n wrote the file |
| `event_count` | `integer` | `count` | `0` = broken scraper |
| `schema_version` | `integer` | `schemaVersion` | always `1` for now |
| `imported_at` | `timestamptz` | – | when the import read it |
| **PK** `(venue_code, language)` | | | |

### `events`

| Column | Type | From JSON | Notes |
|---|---|---|---|
| `id` | `text` **PK** | `id` | `ab:some-slug`: the scraper's id the first time we saw the event, never changes (see `event_source_ids`) |
| `venue_code` | `text` FK → `venues` | `source` (envelope) | |
| `category` | `event_category` | `category` | |
| `location_venue` | `text` | `location.venue` | can differ from the venue name |
| `city` | `text` | `location.city` | |
| `address` | `text` null | `location.address` | |
| `lat`, `lng` | `double precision` null | `location.geo` | |
| `image`, `thumbnail` | `text` null | `image`, `thumbnail` | |
| `performance_language` | `text` null | `language` | language **of the show**, not of the file |
| `details` | `jsonb` null | `details` | shape depends on category (movie, stage, exhibition) |
| `first_start` | `timestamptz` null | min of `sessions[].start` | for sorting; null when only dates are known |
| `last_date` | `date` | max of `sessions[].end` / `date` | to hide past events cheaply |
| `first_seen_at` | `timestamptz` | – | first import that saw it, never updated |
| `last_seen_at` | `timestamptz` | – | last import that saw it |

### `event_source_ids`

The scraper's ids of each event. Some venues build the id from the page's address: Trix's nl page is
`trix:almost-monday`, its en page `trix:almost-monday-1`, and an address can change. The import looks every id up here
first, so an event keeps the same `events.id` (and the users' marks) whatever its id in today's file. Filled by
`src/lib/import/event-ids-store.ts`; how an unknown id is matched: `src/lib/import/event-ids.ts`.

| Column | Type | Notes |
|---|---|---|
| `source_id` | `text` **PK** | the id in the scrape file |
| `event_id` | `text` FK → `events` (cascade) | the event it belongs to; the same value for the first id met |
| `created_at` | `timestamptz` | first import that met this id |

### `event_translations`

| Column | Type | From JSON |
|---|---|---|
| `event_id` | `text` FK → `events` (**on delete cascade**) | `id` |
| `language` | `char(2)` | file name |
| `title` | `text` | `title` |
| `subtitle` | `text` null | `subtitle` |
| `description` | `text` null | `description` |
| `url` | `text` | `url` |
| `tags` | `text[]` null | `tags` |
| **PK** `(event_id, language)` | | |

`on delete cascade`: deleting an event (by hand) deletes its translations and sessions too.

### `sessions`

| Column | Type | From JSON | Notes |
|---|---|---|---|
| `id` | `bigint` identity **PK** | – | generated by PostgreSQL (1, 2, 3…) |
| `event_id` | `text` FK → `events` (cascade) | | |
| `position` | `integer` | array index | keeps the original order |
| `start_raw` | `text` | `start` | original string, returned as-is |
| `start_at` | `timestamptz` null | `start` | null when `start` is a plain date |
| `date` | `date` | `date` | always present: filter by day on this |
| `end_raw` | `text` null | `end` | |
| `end_at` | `timestamptz` null | `end` | |
| `end_date` | `date` null | `end` | |
| `time`, `doors` | `time` null | `time`, `doors` | PostgreSQL returns `20:00:00`, the API `20:00` |
| `room` | `text` null | `room` | |
| `status` | `session_status` | `status` | |
| `ticket_url` | `text` null | `ticketUrl` | |
| `prices` | `jsonb` null | `prices` | `[{label, amount, currency}]` |
| `attributes` | `text[]` null | `attributes` | "OV", "3D"… |
| `participants` | `jsonb` null | `participants` | `[{name, role, time, area}]` |

### Login tables (task 013)

Used by **Better Auth** (`src/lib/login/auth.ts`), which calls them `user`, `session`, `account`, `verification`;
the config maps those names to our tables. Two renames: `sessions` already holds event dates, and `user` is a
reserved word in PostgreSQL. ids are random strings generated by Better Auth.

`users`: created at the **first login** (no separate sign-up).

| Column | Type | Notes |
|---|---|---|
| `id` | `text` **PK** | |
| `name` | `text` | required by Better Auth, `""` for now (we only ask for the e-mail) |
| `email` | `text` unique | lowercase |
| `email_verified` | `boolean` | `true` after a magic link login (clicking the link proves the address) |
| `image` | `text` null | unused (Google login later) |
| `created_at`, `updated_at` | `timestamptz` | |

`auth_sessions`: one row per logged-in browser. The cookie `better-auth.session_token` holds `token` (signed with
`BETTER_AUTH_SECRET`). Deleting a row logs that browser out; deleting a user deletes its sessions (`on delete cascade`).

| Column | Type | Notes |
|---|---|---|
| `id` | `text` **PK** | |
| `user_id` | `text` FK → `users` | cascade |
| `token` | `text` unique | the cookie's value |
| `expires_at` | `timestamptz` | 30 days after the last refresh (refreshed at most once a day while the user is active) |
| `ip_address`, `user_agent` | `text` null | which device / browser |
| `created_at`, `updated_at` | `timestamptz` | |

`auth_accounts`: one row per login method of a user (`provider_id` = `magic-link`… later `google`). The token
columns (`access_token`, `refresh_token`, `id_token`, `*_expires_at`, `scope`) are for Google login later;
`password` stays empty (no passwords on this site). FK `user_id` → `users`, cascade.

`auth_verifications`: one row per login mail not used yet. `identifier` = `magic-link:<SHA-256 of the token>` (the
token itself is only in the mail), `value` = JSON `{ type, email }`, `expires_at` = 15 minutes after sending.
The row is deleted when the link is used; expired rows are deleted by Better Auth when it next checks a token.

### AI app tables (feature 005)

Used by Better Auth's plugins `mcp`, `cimd` (names `oauthClient`, `oauthConsent`…) and `jwt` (`jwks`): our OAuth server,
see `docs/api-reference.md`. The plugins decide the columns; many stay empty. ids are random strings.

```
users 1───* oauth_consents ───────* 1 oauth_clients 1───* oauth_client_resources *───1 oauth_resources
  └───────* oauth_refresh_tokens ─* 1 ┘
```

- **user deleted** → consents and tokens deleted (cascade). AI app deleted → its consents, tokens and links deleted
- **"Disconnect" on the profile** → the consents and tokens of that user and app deleted (`src/lib/login/connected-apps.ts`)
- **AI app unused for 30 days** → its row in `oauth_consents` no longer counts, and is deleted when the app asks to connect
  again (`src/lib/login/app-permission.ts`). `updated_at`: the last time the app asked to connect
- **website login ended** (`auth_sessions` row deleted) → `session_id` of the tokens becomes `NULL`, they keep working

| Table | Columns that matter |
|---|---|
| `oauth_clients` | `client_id` (unique: the address of the app's metadata document), `name`, `uri`, `redirect_uris` (where the user may be sent back), `token_endpoint_auth_method`; `user_id` stays `NULL`: an app belongs to nobody |
| `oauth_consents` | `client_id` → `oauth_clients.client_id`, `user_id` → `users`, `scopes`, `created_at` |
| `oauth_refresh_tokens` | `token` (a hash), `client_id`, `user_id`, `session_id` → `auth_sessions`, `expires_at` (30 days), `revoked`: each use revokes the row and adds a new one; `rotation_replay_response`: the last answer, encrypted, repeated during 30 seconds |
| `oauth_access_tokens` | the same, `token` is a hash; the normal access tokens (for `/api/mcp`) are signed and **not stored** |
| `oauth_resources` | `identifier` = `<BETTER_AUTH_URL>/api/mcp`, added when the app starts |
| `oauth_client_resources` | `client_id` + `resource_id` (unique together) |
| `oauth_client_assertions` | `expires_at`: only for apps with their own key (ChatGPT) |
| `auth_signing_keys` | `public_key`, `private_key` (encrypted with `BETTER_AUTH_SECRET`: changing that secret makes the key unusable, delete the row then) |

### Marks tables (task 028)

What a logged-in user marked. Two kinds of marks: "seen" / "interested" are about an **event**, "like" /
"dislike" about an **artist** (next section). `user_event_marks` is written by `src/lib/marks/marks.ts` (`setSeen`,
`setInterested`, `markPageSeen`, `markPageNotSeen`); `getMarks` reads both. Both tables have a **composite primary key**: one row per user and event /
artist is a rule of the database, so a write is an upsert (`INSERT … ON CONFLICT DO UPDATE`).

`user_event_marks`: one row per event the user marked. No row = neither seen nor interested.
- "seen" applies to every date of a show (`src/lib/marks/same-show.ts`): a tap writes one row per upcoming event with
  the same venue and exact same title; the import adds the row for a date that appears later

| Column | Type | Notes |
|---|---|---|
| `user_id` | `text` **PK**, FK → `users` | cascade: deleting a user deletes their marks |
| `event_id` | `text` **PK**, FK → `events` | cascade (events are never deleted by the import, so a mark keeps its event) |
| `seen` | `boolean` default `false` | hidden from the "new events" list |
| `interested` | `boolean` default `false` | the heart toggle; independent of `seen`; kept by "mark page as seen" |
| `updated_at` | `timestamptz` | last change |

### Artists tables (task 028, feature 004)

One state per user and artist: liked, disliked or nothing (no row). The thumbs on the cards and the lists in the
profile write the same rows, with `src/lib/your-artists/artist-lists.ts`. A **many-to-many** relation: an artist is
stored once in `artists`, `user_artist_reactions` says who likes or dislikes it.

`artists`: one row per artist somebody liked or disliked, shared by every user. A row is never deleted.

| Column | Type | Notes |
|---|---|---|
| `id` | `bigint` **PK**, generated | |
| `match_key` | `text` unique | `artistMatchKey(name)`: no accents, case, punctuation or leading "The": `blackkeys` |
| `name` | `text` | a spelling, the one of the first user who had it |
| `created_at` | `timestamptz` | first time somebody had it |

`user_artist_reactions`: one row per artist the user liked or disliked. At most 2000 per user, both reactions together
(checked by the code).

| Column | Type | Notes |
|---|---|---|
| `user_id` | `text` **PK**, FK → `users` | cascade: deleting a user deletes their lists |
| `artist_id` | `bigint` **PK**, FK → `artists` | no cascade: an artist somebody reacted to can't be deleted |
| `artist_name` | `text` | as this user typed it, or as on the card they tapped |
| `reaction` | `artist_reaction` | `like` or `dislike`: one column, so never both |
| `updated_at` | `timestamptz` | last change |

- there is no link with the scraped artists (`sessions.participants`): the names are compared in TypeScript with
  `artistMatchKey`, so a reaction also applies to events imported later
- `match_key` holds the result of `artistMatchKey`: changing that function needs a migration that computes the keys
  again. `0008_artist_reactions_merged.sql` has the same rule in SQL, tested in `src/db/merge-artists-migration.test.ts`
- a reaction never writes `user_event_marks`: "seen" is about an event the user looked at, a dislike about an artist

### Feedback table (feature 003)

`feedback_messages`: one row per message a visitor sent with the feedback form (`/<lang>/feedback`): a venue to add,
a bug, or anything else. The owner reads them on the admin page and sets their status. Written and read by
`src/lib/feedback/messages.ts` (`createFeedbackMessage`, `listFeedbackMessages`, `countNewFeedbackMessages`,
`setFeedbackStatus`, `deleteFeedbackMessage`); the values are checked before by `src/lib/feedback/validate.ts`.

| Column | Type | Notes |
|---|---|---|
| `id` | `bigint` **PK**, generated | |
| `type` | `feedback_type` | `venue`, `bug` or `other` |
| `status` | `feedback_status` default `new` | `new` when it arrives, then `read` / `done` (admin page) |
| `venue_name` | `text` nullable | venue suggestions only (required there), 200 characters at most |
| `venue_city` | `text` nullable | venue suggestions only, 100 at most |
| `venue_website` | `text` nullable | venue suggestions only, 500 at most; `https://` added when the visitor left it out |
| `message` | `text` nullable | required for `bug` / `other`, optional for `venue`; 2000 at most |
| `email` | `text` nullable | to answer the visitor, optional; 254 at most |
| `user_id` | `text` nullable, FK → `users` | the sender's account when logged in; **set null** when the account is deleted: the message stays |
| `language` | `char(2)` | the page language (`en`, `fr`, `nl`) |
| `user_agent` | `text` nullable | the browser, to help with bugs; cut to 500 characters |
| `created_at` | `timestamptz` | sent at; the admin list is sorted on it, newest first |
| `updated_at` | `timestamptz` | last status change |

A deleted message is gone for good (no bin). The admin cookie is **not** in the database: it's a signed, expiring
value (feature 003, task 3).

## Indexes

| Index | Columns | Used for |
|---|---|---|
| `events_venue_idx` | `events (venue_code)` | `?venue=` filter |
| `events_first_start_idx` | `events (first_start)` | sort by date |
| `events_last_date_idx` | `events (last_date)` | "upcoming only" |
| `event_source_ids_event_idx` | `event_source_ids (event_id)` | an event's scraper ids |
| `sessions_event_idx` | `sessions (event_id)` | load an event's sessions |
| `sessions_date_idx` | `sessions (date)` | filter by day |
| `auth_sessions_user_idx` | `auth_sessions (user_id)` | a user's sessions (log out everywhere) |
| `auth_accounts_user_idx` | `auth_accounts (user_id)` | a user's login methods |
| `auth_verifications_identifier_idx` | `auth_verifications (identifier)` | find a login token |
| `oauth_…_client_idx`, `oauth_…_user_idx`, `oauth_…_session_idx`, `oauth_…_code_idx`, `oauth_…_refresh_idx`, `oauth_…_resource_idx` | the foreign keys (and the code) of the AI app tables | a user's or an app's connections and tokens |
| `oauth_client_resources_client_resource_idx` | `oauth_client_resources (client_id, resource_id)` unique | one link per app and resource |
| `feedback_messages_created_at_idx` | `feedback_messages (created_at)` | admin list, newest first |

Primary keys get an index automatically (`events_pkey`, `event_translations_event_id_language_pk`…).

---

## Example queries

```sql
-- Upcoming concerts in Brussels, French title (only events that have a French translation)
SELECT e.id, t.title, e.first_start
FROM events e
JOIN event_translations t ON t.event_id = e.id AND t.language = 'fr'
WHERE e.category = 'concert' AND e.city = 'Brussels' AND e.last_date >= current_date
ORDER BY e.first_start;

-- Same, with the language fallback fr → en → nl: one row per event (PostgreSQL's DISTINCT ON)
SELECT DISTINCT ON (e.id) e.id, t.language, t.title, e.first_start
FROM events e
JOIN event_translations t ON t.event_id = e.id
WHERE e.last_date >= current_date
ORDER BY e.id, array_position(ARRAY['fr','en','nl'], t.language::text);

-- Freshness of every file: a file not scraped for 2 days, or with 0 events, means a broken scraper
SELECT venue_code, language, scraped_at, event_count, imported_at
FROM scrape_files
ORDER BY scraped_at;

-- Sold-out sessions per venue, from today
SELECT e.venue_code, count(*) AS sold_out
FROM sessions s JOIN events e ON e.id = s.event_id
WHERE s.status = 'sold_out' AND s.date >= current_date
GROUP BY e.venue_code ORDER BY sold_out DESC;

-- Everyone on stage for one event (JSONB array → rows)
SELECT s.date, p ->> 'name' AS name, p ->> 'role' AS role
FROM sessions s, jsonb_array_elements(s.participants) AS p
WHERE s.event_id = 'ab:some-slug';

-- A user's liked artists (their events: the app compares the names in TypeScript, see "Artists tables")
SELECT r.artist_name, a.match_key
FROM user_artist_reactions r
JOIN artists a ON a.id = r.artist_id
WHERE r.user_id = '<user id>' AND r.reaction = 'like'
ORDER BY r.artist_name;

-- Events that left the venue's website (kept, but no longer returned by the API)
SELECT e.id, e.last_seen_at
FROM events e
WHERE e.last_seen_at < (SELECT max(imported_at) FROM scrape_files sf WHERE sf.venue_code = e.venue_code);
```

## Changing the schema

Full workflow, who applies migrations where, and troubleshooting: [`migrations.md`](migrations.md). In short:

1. Edit `src/db/schema.ts`.
2. `npm run db:generate` → a new `drizzle/000X_….sql`. **Read it.**
3. `npm run db:migrate` → applied to the local database.
4. Update this document, commit schema + migration + doc together. Prod gets the migration on deploy (task 009).

Never edit a migration that already ran in prod: write a new one. Details: task 003, "How a database change goes
from dev to prod".
