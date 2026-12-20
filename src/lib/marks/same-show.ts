// "Seen" applies to every date of a show (2026-12-20). Some venues make one event per date (Bart Peeters at AB on 20,
// 22 and 23 January), or a new event when a show moves: a second date of a show you've seen isn't a discovery.
// Same show = same venue + exact same title, in at least one language.
import { sql } from "drizzle-orm";
import type { getDb } from "@/db";
import { events, eventTranslations, userEventMarks } from "@/db/schema";

type Db = ReturnType<typeof getDb>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** These events + the other dates of their shows, each id once. Past dates are left out: nobody sees them any more. */
export async function withOtherDates(db: Db | Tx, eventIds: string[]): Promise<string[]> {
  if (eventIds.length === 0) return [];
  // one parameter per id: in ($1, $2, …)
  const list = sql.join(eventIds.map((id) => sql`${id}`), sql`, `);
  const { rows } = await db.execute<{ id: string }>(sql`
    select distinct other.id
    from ${events} e
    join ${eventTranslations} t on t.event_id = e.id
    join ${events} other on other.venue_code = e.venue_code and other.last_date >= current_date
    join ${eventTranslations} ot on ot.event_id = other.id and ot.language = t.language and ot.title = t.title
    where e.id in (${list})`);
  return [...new Set([...eventIds, ...rows.map((r) => r.id)])];
}

/**
 * End of an import: a date that just appeared becomes seen for the users who have seen another date of the show.
 * - only where the user has no mark yet (ON CONFLICT DO NOTHING): what they chose for that date stays
 * - only while the seen date is still to come: an artist back with the same title a year later is new again
 */
export async function markNewDatesSeen(tx: Tx) {
  await tx.execute(sql`
    insert into ${userEventMarks} (user_id, event_id, seen)
    select distinct m.user_id, other.id, true
    from ${userEventMarks} m
    join ${events} e on e.id = m.event_id and e.last_date >= current_date
    join ${eventTranslations} t on t.event_id = e.id
    join ${events} other on other.venue_code = e.venue_code and other.id <> e.id and other.last_date >= current_date
    join ${eventTranslations} ot on ot.event_id = other.id and ot.language = t.language and ot.title = t.title
    where m.seen
    on conflict (user_id, event_id) do nothing`);
}
