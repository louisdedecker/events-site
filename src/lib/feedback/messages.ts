// Reading and writing the feedback messages (feature 003). Plain functions: the feedback form's Server Action calls
// createFeedbackMessage, the admin page the others. They never check WHO is calling: the caller does (the form is
// open to everyone; the admin actions check the admin cookie first).
import { and, count, desc, eq, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { feedbackMessages } from "@/db/schema";
import type { FeedbackType, FeedbackValues } from "./validate";

export const FEEDBACK_STATUSES = ["new", "read", "done"] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

/** A stored message, as the admin page shows it. */
export type FeedbackMessage = typeof feedbackMessages.$inferSelect;

/** What the form sends (already validated), plus the context of M8. */
export type NewFeedbackMessage = FeedbackValues & {
  language: string; // the page language: en / fr / nl
  userId: string | null; // the logged-in visitor, or null
  userAgent: string | null;
};

const USER_AGENT_MAX = 500; // §Limits: enough to tell the browser, not a place to store a whole payload

/** Stores a message (status new). Returns its id. */
export async function createFeedbackMessage(input: NewFeedbackMessage): Promise<number> {
  const [row] = await getDb()
    .insert(feedbackMessages)
    .values({ ...input, userAgent: input.userAgent?.slice(0, USER_AGENT_MAX) ?? null })
    .returning({ id: feedbackMessages.id });
  return row.id;
}

/** Every message, newest first, optionally only one type and / or one status (the admin filters). */
export async function listFeedbackMessages(
  filters: { type?: FeedbackType; status?: FeedbackStatus } = {},
): Promise<FeedbackMessage[]> {
  const where: SQL[] = [];
  if (filters.type) where.push(eq(feedbackMessages.type, filters.type));
  if (filters.status) where.push(eq(feedbackMessages.status, filters.status));
  return getDb()
    .select()
    .from(feedbackMessages)
    .where(and(...where)) // and() of nothing = no WHERE
    .orderBy(desc(feedbackMessages.createdAt), desc(feedbackMessages.id));
}

/** How many messages are still new ("Messages · 3 new"). */
export async function countNewFeedbackMessages(): Promise<number> {
  const [row] = await getDb().select({ n: count() }).from(feedbackMessages).where(eq(feedbackMessages.status, "new"));
  return row.n;
}

/** Sets a message's status (new / read / done). An unknown id changes nothing. */
export async function setFeedbackStatus(id: number, status: FeedbackStatus): Promise<void> {
  await getDb().update(feedbackMessages).set({ status, updatedAt: new Date() }).where(eq(feedbackMessages.id, id));
}

/** Deletes a message for good (no bin). An unknown id changes nothing. */
export async function deleteFeedbackMessage(id: number): Promise<void> {
  await getDb().delete(feedbackMessages).where(eq(feedbackMessages.id, id));
}
