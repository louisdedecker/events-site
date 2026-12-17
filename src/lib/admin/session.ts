// The admin "session" (feature 003, M11–M14): one password from the environment, no account, no session table.
// Logged in = the browser has a cookie `<expiry>.<signature>`:
// - expiry: when the cookie stops working (ms since 1970), 7 days after the login
// - signature: HMAC-SHA256 of the expiry, with a key made from ADMIN_PASSWORD + BETTER_AUTH_SECRET
// Nobody can forge a signature without both secrets; changing ADMIN_PASSWORD changes the key, so every cookie signed
// before stops working (M14). The password itself is never in the cookie.
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { env } from "@/lib/env";

export const ADMIN_COOKIE = "admin_session";
export const ADMIN_SESSION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days (M12)

/** The two secrets the signing key is made from. Default: the environment; tests pass their own. */
export type AdminSecrets = { password: string | undefined; secret: string };

const envSecrets = (): AdminSecrets => ({ password: env.adminPassword, secret: env.betterAuthSecret });

/** Constant-time comparison: `===` stops at the first wrong character, which leaks it through the response time. */
function sameString(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  // timingSafeEqual throws on different lengths; the length isn't a secret
  return left.length === right.length && timingSafeEqual(left, right);
}

/** True when `sent` is ADMIN_PASSWORD. No password set (or empty) → always false (M11). */
export function checkPassword(sent: unknown, expected: string | undefined = env.adminPassword): boolean {
  if (!expected || typeof sent !== "string") return false;
  return sameString(sent, expected);
}

/** The signing key: changes when the password (or the app's secret) changes. */
function signingKey({ password, secret }: AdminSecrets): Buffer {
  return createHmac("sha256", secret).update(`admin:${password}`).digest();
}

function sign(expiry: string, secrets: AdminSecrets): string {
  return createHmac("sha256", signingKey(secrets)).update(expiry).digest("base64url");
}

/** A new cookie value, valid for 7 days from `now`. */
export function createAdminToken(now: number, secrets: AdminSecrets = envSecrets()): string {
  if (!secrets.password) throw new Error("ADMIN_PASSWORD is not set");
  const expiry = String(now + ADMIN_SESSION_MS);
  return `${expiry}.${sign(expiry, secrets)}`;
}

/** True when `token` was signed with these secrets and hasn't expired at `now`. */
export function verifyAdminToken(token: string | undefined, now: number, secrets: AdminSecrets = envSecrets()): boolean {
  if (!token || !secrets.password) return false;
  const match = /^(\d{1,15})\.([\w-]+)$/.exec(token);
  if (!match) return false;
  const [, expiry, signature] = match;
  if (!sameString(signature, sign(expiry, secrets))) return false;
  return Number(expiry) > now;
}

/** The cookie's options (M12): not readable from JavaScript, sent on same-site requests and links, https in prod. */
export function adminCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: env.appEnv === "production",
    path: "/",
    maxAge: ADMIN_SESSION_MS / 1000, // seconds
  };
}

/**
 * Is the current request from the admin? For Server Components (wrap in <Suspense>) and Server Actions.
 * cookies() first: at build time it stops here, before reading the secrets. connection() before Date.now(): the
 * time of a real request, not of a prerender.
 */
export async function isAdmin(): Promise<boolean> {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  await connection();
  if (!env.adminPassword) return false;
  return verifyAdminToken(token, Date.now());
}
