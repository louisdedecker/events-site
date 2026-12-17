import { describe, expect, it } from "vitest";
import { createRateLimiter } from "@/lib/rate-limit";
import { tryAdminLogin } from "./login";
import { ADMIN_SESSION_MS, checkPassword, createAdminToken, verifyAdminToken, type AdminSecrets } from "./session";

const secrets: AdminSecrets = { password: "correct horse", secret: "app-secret" };
const now = Date.UTC(2026, 11, 17, 12, 0);

describe("checkPassword (M12)", () => {
  it("right password → true, wrong → false", () => {
    expect(checkPassword("correct horse", "correct horse")).toBe(true);
    expect(checkPassword("correct hors", "correct horse")).toBe(false);
    expect(checkPassword("correct horsE", "correct horse")).toBe(false);
    expect(checkPassword("", "correct horse")).toBe(false);
  });

  it("no password set → always false (M11)", () => {
    expect(checkPassword("", undefined)).toBe(false);
    expect(checkPassword("anything", undefined)).toBe(false);
    expect(checkPassword("", "")).toBe(false);
  });

  it("something that isn't a string (a File from the form) → false", () => {
    expect(checkPassword(null, "x")).toBe(false);
    expect(checkPassword(new Blob(["x"]), "x")).toBe(false);
  });
});

describe("admin token (M14)", () => {
  it("a new token is valid until its expiry, 7 days later", () => {
    const token = createAdminToken(now, secrets);
    expect(token).toMatch(/^\d+\.[\w-]+$/);
    expect(token).not.toContain("correct");
    expect(verifyAdminToken(token, now, secrets)).toBe(true);
    expect(verifyAdminToken(token, now + ADMIN_SESSION_MS - 1, secrets)).toBe(true);
  });

  it("expired → invalid", () => {
    const token = createAdminToken(now, secrets);
    expect(verifyAdminToken(token, now + ADMIN_SESSION_MS, secrets)).toBe(false);
    expect(verifyAdminToken(token, now + 30 * ADMIN_SESSION_MS, secrets)).toBe(false);
  });

  it("tampered → invalid (a later expiry, another signature, garbage)", () => {
    const token = createAdminToken(now, secrets);
    const [expiry, signature] = token.split(".");
    expect(verifyAdminToken(`${Number(expiry) + 1000}.${signature}`, now, secrets)).toBe(false);
    expect(verifyAdminToken(`${expiry}.${signature.slice(0, -1)}A`, now, secrets)).toBe(false);
    expect(verifyAdminToken(`${expiry}.`, now, secrets)).toBe(false);
    expect(verifyAdminToken("garbage", now, secrets)).toBe(false);
    expect(verifyAdminToken("", now, secrets)).toBe(false);
    expect(verifyAdminToken(undefined, now, secrets)).toBe(false);
  });

  it("signed with another password (ADMIN_PASSWORD changed) → invalid", () => {
    const token = createAdminToken(now, secrets);
    expect(verifyAdminToken(token, now, { ...secrets, password: "new password" })).toBe(false);
  });

  it("signed with another app secret → invalid", () => {
    const token = createAdminToken(now, secrets);
    expect(verifyAdminToken(token, now, { ...secrets, secret: "other" })).toBe(false);
  });

  it("no password set → no token can be made or accepted (M11)", () => {
    const token = createAdminToken(now, secrets);
    expect(verifyAdminToken(token, now, { ...secrets, password: undefined })).toBe(false);
    expect(() => createAdminToken(now, { ...secrets, password: undefined })).toThrow();
  });
});

describe("tryAdminLogin (M12, M13)", () => {
  const setup = () => ({
    check: (sent: unknown) => checkPassword(sent, "correct horse"),
    limiter: createRateLimiter({ max: 5, windowMs: 60_000 }),
  });

  it("right password → ok, wrong → wrong", () => {
    const deps = setup();
    expect(tryAdminLogin("nope", "1.2.3.4", deps)).toBe("wrong");
    expect(tryAdminLogin("correct horse", "1.2.3.4", deps)).toBe("ok");
  });

  it("a sixth try within a minute → tooMany, even with the right password; another IP isn't blocked", () => {
    const deps = setup();
    for (let i = 0; i < 5; i++) expect(tryAdminLogin("nope", "1.2.3.4", deps)).toBe("wrong");
    expect(tryAdminLogin("nope", "1.2.3.4", deps)).toBe("tooMany");
    expect(tryAdminLogin("correct horse", "1.2.3.4", deps)).toBe("tooMany");
    expect(tryAdminLogin("correct horse", "5.6.7.8", deps)).toBe("ok");
  });
});
