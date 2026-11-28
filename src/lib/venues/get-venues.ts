import { asc } from "drizzle-orm";
import { db } from "@/db";
import { venues } from "@/db/schema";

/** For the venue dropdown on /events (task 00011): code + display name, sorted by name. */
export async function getVenues() {
  // Drizzle infers the return type: Promise<{ code: string; name: string }[]>
  return db.select({ code: venues.code, name: venues.name }).from(venues).orderBy(asc(venues.name));
}
