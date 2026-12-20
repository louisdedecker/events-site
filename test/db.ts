// Helpers for integration tests (tests that use the real test database).
import { sql } from "drizzle-orm";
import { getDb } from "@/db";

/**
 * Empties every table: each test starts from a known state. RESTART IDENTITY resets sessions.id to 1.
 * Emptying `users` empties the AI apps' tables too (cascade). Kept: oauth_resources and auth_signing_keys, which Better
 * Auth fills once when it starts.
 */
export async function resetDatabase() {
  await getDb().execute(
    sql`truncate table sessions, event_translations, event_source_ids, events, scrape_files, venues, users, auth_sessions, auth_accounts, auth_verifications, user_event_marks, user_artist_reactions, artists, feedback_messages restart identity cascade`,
  );
}

/** Row count of each table, to compare before / after. */
export async function countRows() {
  const { rows } = await getDb().execute<Record<string, number>>(sql`
    select (select count(*) from venues)::int as venues,
           (select count(*) from scrape_files)::int as scrape_files,
           (select count(*) from events)::int as events,
           (select count(*) from event_translations)::int as event_translations,
           (select count(*) from sessions)::int as sessions`);
  return rows[0];
}
