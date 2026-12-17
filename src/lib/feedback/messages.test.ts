// Integration tests: they use the real test database (bel_events_test, see .env.test and test/global-setup.ts).
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db";
import { feedbackMessages, users } from "@/db/schema";
import { resetDatabase } from "../../../test/db";
import {
  countNewFeedbackMessages,
  createFeedbackMessage,
  deleteFeedbackMessage,
  listFeedbackMessages,
  setFeedbackStatus,
} from "./messages";

const venue = { type: "venue", venueName: "Het Depot", venueCity: "Leuven", venueWebsite: "https://hetdepot.be", message: null, email: "jane@example.com" } as const;
const bug = { type: "bug", venueName: null, venueCity: null, venueWebsite: null, message: "The filter is broken", email: null } as const;
const other = { type: "other", venueName: null, venueCity: null, venueWebsite: null, message: "Nice site", email: null } as const;

/** Sets created_at by hand, so the order doesn't depend on how fast the inserts run. */
const setCreatedAt = (id: number, iso: string) =>
  getDb().update(feedbackMessages).set({ createdAt: new Date(iso) }).where(eq(feedbackMessages.id, id));

describe("feedback messages (database)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("stores a message with its context, status new (M8)", async () => {
    const id = await createFeedbackMessage({ ...venue, language: "fr", userId: null, userAgent: "Mozilla/5.0" });
    const [row] = await listFeedbackMessages();
    expect(row).toMatchObject({ id, ...venue, status: "new", language: "fr", userId: null, userAgent: "Mozilla/5.0" });
    expect(row.createdAt).toBeInstanceOf(Date);
  });

  it("keeps at most 500 characters of the user agent (§Limits)", async () => {
    await createFeedbackMessage({ ...bug, language: "en", userId: null, userAgent: "x".repeat(600) });
    const [row] = await listFeedbackMessages();
    expect(row.userAgent).toHaveLength(500);
  });

  it("lists newest first, filtered by type and / or status (M15, M16)", async () => {
    const a = await createFeedbackMessage({ ...venue, language: "en", userId: null, userAgent: null });
    const b = await createFeedbackMessage({ ...bug, language: "en", userId: null, userAgent: null });
    const c = await createFeedbackMessage({ ...other, language: "nl", userId: null, userAgent: null });
    await setCreatedAt(a, "2026-12-17T10:00:00Z");
    await setCreatedAt(b, "2026-12-17T12:00:00Z");
    await setCreatedAt(c, "2026-12-17T11:00:00Z");
    await setFeedbackStatus(c, "done");

    const ids = async (filters?: Parameters<typeof listFeedbackMessages>[0]) =>
      (await listFeedbackMessages(filters)).map((m) => m.id);
    expect(await ids()).toEqual([b, c, a]);
    expect(await ids({ type: "bug" })).toEqual([b]);
    expect(await ids({ status: "new" })).toEqual([b, a]);
    expect(await ids({ type: "other", status: "done" })).toEqual([c]);
    expect(await ids({ type: "venue", status: "done" })).toEqual([]);
  });

  it("counts the new messages (M16)", async () => {
    expect(await countNewFeedbackMessages()).toBe(0);
    const a = await createFeedbackMessage({ ...venue, language: "en", userId: null, userAgent: null });
    await createFeedbackMessage({ ...bug, language: "en", userId: null, userAgent: null });
    expect(await countNewFeedbackMessages()).toBe(2);
    await setFeedbackStatus(a, "read");
    expect(await countNewFeedbackMessages()).toBe(1);
  });

  it("a status change updates updated_at (M17)", async () => {
    const id = await createFeedbackMessage({ ...bug, language: "en", userId: null, userAgent: null });
    await getDb().update(feedbackMessages).set({ updatedAt: new Date("2026-01-01T00:00:00Z") }).where(eq(feedbackMessages.id, id));
    await setFeedbackStatus(id, "read");
    const [row] = await listFeedbackMessages();
    expect(row.status).toBe("read");
    expect(row.updatedAt.getTime()).toBeGreaterThan(new Date("2026-01-02T00:00:00Z").getTime());
  });

  it("deletes a message for good (M18)", async () => {
    const id = await createFeedbackMessage({ ...bug, language: "en", userId: null, userAgent: null });
    await createFeedbackMessage({ ...other, language: "en", userId: null, userAgent: null });
    await deleteFeedbackMessage(id);
    expect((await listFeedbackMessages()).map((m) => m.id)).not.toContain(id);
    expect(await listFeedbackMessages()).toHaveLength(1);
  });

  it("keeps the message, without the user, when the sender's account is deleted (§Data)", async () => {
    await getDb().insert(users).values({ id: "user-jane", name: "", email: "jane@example.com" });
    await createFeedbackMessage({ ...bug, language: "en", userId: "user-jane", userAgent: null });
    expect((await listFeedbackMessages())[0].userId).toBe("user-jane");
    await getDb().delete(users).where(eq(users.id, "user-jane"));
    const rows = await listFeedbackMessages();
    expect(rows).toHaveLength(1);
    expect(rows[0].userId).toBeNull();
  });
});
