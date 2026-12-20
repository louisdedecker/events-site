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
  uniqueIndex,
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

// ─── AI apps connected to an account (feature 005) ──────────────────────────────────────────────────────────────────
// Our OAuth server: an AI app (Claude, ChatGPT…) gets a token to use /api/mcp for a user. Tables of Better Auth's
// plugins `mcp`, `cimd` and `jwt`, mapped in src/lib/login/auth.ts; the property names and types are theirs, all their
// columns are needed even when we leave them empty. Everything of a user goes with the user (cascade).

/** One row per AI app that asked to connect. `clientId` = the address of its public metadata document. */
export const oauthClients = pgTable(
  "oauth_clients",
  {
    id: text("id").primaryKey(),
    clientId: text("client_id").notNull().unique(),
    clientSecret: text("client_secret"),
    clientDiscoveryId: text("client_discovery_id"),
    disabled: boolean("disabled").default(false),
    skipConsent: boolean("skip_consent"),
    enableEndSession: boolean("enable_end_session"),
    subjectType: text("subject_type"),
    scopes: text("scopes").array(),
    clientCredentialsScopes: text("client_credentials_scopes").array().default([]),
    userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }),
    name: text("name"),
    uri: text("uri"),
    icon: text("icon"),
    contacts: text("contacts").array(),
    tos: text("tos"),
    policy: text("policy"),
    softwareId: text("software_id"),
    softwareVersion: text("software_version"),
    softwareStatement: text("software_statement"),
    redirectUris: text("redirect_uris").array().notNull(),
    postLogoutRedirectUris: text("post_logout_redirect_uris").array(),
    backchannelLogoutUri: text("backchannel_logout_uri"),
    backchannelLogoutSessionRequired: boolean("backchannel_logout_session_required"),
    tokenEndpointAuthMethod: text("token_endpoint_auth_method"),
    applicationType: text("application_type"),
    jwks: text("jwks"),
    jwksUri: text("jwks_uri"),
    grantTypes: text("grant_types").array(),
    responseTypes: text("response_types").array(),
    requirePKCE: boolean("require_pkce"),
    dpopBoundAccessTokens: boolean("dpop_bound_access_tokens").default(false),
    referenceId: text("reference_id"),
    metadata: jsonb("metadata"),
  },
  (t) => [index("oauth_clients_user_idx").on(t.userId)],
);

/** What a token gives access to: one row, /api/mcp. Added by Better Auth when the app starts. */
export const oauthResources = pgTable("oauth_resources", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull().unique(),
  name: text("name").notNull(),
  accessTokenTtl: integer("access_token_ttl"),
  refreshTokenTtl: integer("refresh_token_ttl"),
  signingAlgorithm: text("signing_algorithm"),
  signingKeyId: text("signing_key_id"),
  allowedScopes: text("allowed_scopes").array(),
  customClaims: jsonb("custom_claims"),
  dpopBoundAccessTokensRequired: boolean("dpop_bound_access_tokens_required").default(false),
  disabled: boolean("disabled").default(false),
  createdAt: timestamp("created_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }),
  policyVersion: integer("policy_version").default(1),
  metadata: jsonb("metadata"),
});

/** Which AI app may ask a token for which resource. */
export const oauthClientResources = pgTable(
  "oauth_client_resources",
  {
    id: text("id").primaryKey(),
    clientId: text("client_id").notNull().references(() => oauthClients.clientId, { onDelete: "cascade" }),
    resourceId: text("resource_id").notNull().references(() => oauthResources.identifier, { onDelete: "cascade" }),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("oauth_client_resources_client_resource_idx").on(t.clientId, t.resourceId),
    index("oauth_client_resources_resource_idx").on(t.resourceId),
  ],
);

/** What a user allowed ("Allow"): one row per user and AI app. */
export const oauthConsents = pgTable(
  "oauth_consents",
  {
    id: text("id").primaryKey(),
    clientId: text("client_id").notNull().references(() => oauthClients.clientId, { onDelete: "cascade" }),
    userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
    referenceId: text("reference_id"),
    resources: text("resources").array(),
    requestedUserInfoClaims: text("requested_user_info_claims").array(),
    scopes: text("scopes").array().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }),
  },
  (t) => [index("oauth_consents_client_idx").on(t.clientId), index("oauth_consents_user_idx").on(t.userId)],
);

/**
 * The long-lived token an AI app exchanges for a new access token. Each use replaces it (a new row, 30 days again).
 * `sessionId` is the website login it was made with: "set null", so logging out of the website keeps the connection.
 */
export const oauthRefreshTokens = pgTable(
  "oauth_refresh_tokens",
  {
    id: text("id").primaryKey(),
    token: text("token").notNull().unique(), // a hash, never the token itself
    clientId: text("client_id").notNull().references(() => oauthClients.clientId, { onDelete: "cascade" }),
    sessionId: text("session_id").references(() => authSessions.id, { onDelete: "set null" }),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    referenceId: text("reference_id"),
    authorizationCodeId: text("authorization_code_id"),
    resources: text("resources").array(),
    requestedUserInfoClaims: text("requested_user_info_claims").array(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }),
    revoked: timestamp("revoked", { withTimezone: true }),
    rotatedAt: timestamp("rotated_at", { withTimezone: true }),
    // a refresh repeated within 30 seconds (the answer got lost) gets the same answer again; encrypted
    rotationReplayResponse: text("rotation_replay_response"),
    rotationReplayExpiresAt: timestamp("rotation_replay_expires_at", { withTimezone: true }),
    authTime: timestamp("auth_time", { withTimezone: true }),
    confirmation: jsonb("confirmation"),
    scopes: text("scopes").array().notNull(),
  },
  (t) => [
    index("oauth_refresh_tokens_client_idx").on(t.clientId),
    index("oauth_refresh_tokens_session_idx").on(t.sessionId),
    index("oauth_refresh_tokens_user_idx").on(t.userId),
    index("oauth_refresh_tokens_code_idx").on(t.authorizationCodeId),
  ],
);

/** Access tokens asked without naming /api/mcp. The ones for /api/mcp are signed (JWT) and not stored. */
export const oauthAccessTokens = pgTable(
  "oauth_access_tokens",
  {
    id: text("id").primaryKey(),
    token: text("token").unique(), // a hash
    clientId: text("client_id").notNull().references(() => oauthClients.clientId, { onDelete: "cascade" }),
    sessionId: text("session_id").references(() => authSessions.id, { onDelete: "set null" }),
    userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
    referenceId: text("reference_id"),
    authorizationCodeId: text("authorization_code_id"),
    resources: text("resources").array(),
    requestedUserInfoClaims: text("requested_user_info_claims").array(),
    refreshId: text("refresh_id").references(() => oauthRefreshTokens.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }),
    revoked: timestamp("revoked", { withTimezone: true }),
    confirmation: jsonb("confirmation"),
    scopes: text("scopes").array().notNull(),
  },
  (t) => [
    index("oauth_access_tokens_client_idx").on(t.clientId),
    index("oauth_access_tokens_session_idx").on(t.sessionId),
    index("oauth_access_tokens_user_idx").on(t.userId),
    index("oauth_access_tokens_code_idx").on(t.authorizationCodeId),
    index("oauth_access_tokens_refresh_idx").on(t.refreshId),
  ],
);

/** Signed proofs of identity already used by an AI app that has its own key: each works once. */
export const oauthClientAssertions = pgTable("oauth_client_assertions", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

/** The key pairs that sign the access tokens. Made at the first use; the private key is encrypted. */
export const authSigningKeys = pgTable("auth_signing_keys", {
  id: text("id").primaryKey(),
  publicKey: text("public_key").notNull(),
  privateKey: text("private_key").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  alg: text("alg"),
  crv: text("crv"),
});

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
 * One row per artist somebody liked or disliked, shared by every user (genres can be attached to it later). Not the
 * scraped artists: those are in `sessions.participants`, compared by name when the list is filtered.
 */
export const artists = pgTable("artists", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  matchKey: text("match_key").notNull().unique(), // artistMatchKey(name): "The Black Keys" → "blackkeys"
  name: text("name").notNull(), // the spelling of the first user who had it
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * One row per (user, artist) the user liked or disliked: the thumbs on the cards and the lists of the profile
 * (feature 004). It applies to every event of that artist, also future ones. One `reaction` column: like and dislike
 * at the same time is impossible. Clearing the reaction deletes the row.
 */
export const userArtistReactions = pgTable(
  "user_artist_reactions",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    // no cascade: an artist somebody reacted to can't be deleted
    artistId: bigint("artist_id", { mode: "number" }).notNull().references(() => artists.id),
    artistName: text("artist_name").notNull(), // as this user typed it, or as on the card they tapped
    reaction: artistReaction("reaction").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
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
