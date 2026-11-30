// Integration test (task 013): the whole magic link flow against the test database, without a browser.
// The mail isn't sent: sendMail is replaced by a fake that keeps the last mail, so the test can read the link.
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/db";
import { authSessions, authVerifications, users } from "@/db/schema";
import type { Mail } from "@/lib/mail";
import { resetDatabase } from "../../../test/db";

const sent: Mail[] = [];
vi.mock("@/lib/mail", () => ({ sendMail: async (mail: Mail) => void sent.push(mail) }));

const { getAuth } = await import("./auth");
const headers = new Headers({ "user-agent": "vitest" });

/** Asks for a login mail, returns the link it contains. */
async function requestLink(email: string, redirect = "/fr/events?venue=ab") {
  await getAuth().api.signInMagicLink({ body: { email, metadata: { locale: "fr", redirect } }, headers });
  const link = /http\S+/.exec(sent.at(-1)!.text)![0];
  return new URL(link);
}

describe("magic link login", () => {
  beforeEach(async () => {
    await resetDatabase();
    sent.length = 0;
  });

  it("sends a mail in the user's language, linking to our verify page", async () => {
    const link = await requestLink("louis@example.be");
    expect(sent[0].to).toBe("louis@example.be");
    expect(sent[0].subject).toBe("Votre connexion à bel-events");
    expect(link.pathname).toBe("/fr/login/verify");
    expect(link.searchParams.get("redirect")).toBe("/fr/events?venue=ab");
  });

  it("stores only a hash of the token", async () => {
    const token = (await requestLink("louis@example.be")).searchParams.get("token")!;
    const [row] = await getDb().select().from(authVerifications);
    expect(row.identifier).toMatch(/^magic-link:/);
    expect(row.identifier).not.toContain(token);
  });

  it("never puts another site in the link", async () => {
    const link = await requestLink("louis@example.be", "https://evil.example");
    expect(link.searchParams.get("redirect")).toBe("/fr/events");
  });

  it("first login creates the user and a 30-day session; the token works only once", async () => {
    const token = (await requestLink("louis@example.be")).searchParams.get("token")!;

    const result = await getAuth().api.magicLinkVerify({ query: { token }, headers });
    expect(result.user.email).toBe("louis@example.be");

    const [user] = await getDb().select().from(users).where(eq(users.email, "louis@example.be"));
    expect(user.emailVerified).toBe(true);
    const [session] = await getDb().select().from(authSessions).where(eq(authSessions.userId, user.id));
    const days = (session.expiresAt.getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29.9);
    expect(days).toBeLessThanOrEqual(30);

    // the same link a second time: refused
    await expect(getAuth().api.magicLinkVerify({ query: { token }, headers })).rejects.toThrow();
  });

  it("refuses an unknown token", async () => {
    await expect(getAuth().api.magicLinkVerify({ query: { token: "nope" }, headers })).rejects.toThrow();
  });

  it("logs in the same user again on a second login", async () => {
    for (let i = 0; i < 2; i++) {
      const token = (await requestLink("louis@example.be")).searchParams.get("token")!;
      await getAuth().api.magicLinkVerify({ query: { token }, headers });
    }
    expect(await getDb().select().from(users)).toHaveLength(1);
    expect(await getDb().select().from(authSessions)).toHaveLength(2); // two browsers / logins
  });
});
