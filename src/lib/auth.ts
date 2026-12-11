import { timingSafeEqual } from "node:crypto";

/**
 * True when the request has `Authorization: Bearer <expected>`.
 * `expected` is the route's token: `env.eventsFetchToken` (import), `env.eventsApiToken` (GET /api/events).
 */
export function hasValidToken(request: Request, expectedToken: string): boolean {
  const match = /^Bearer\s+(\S+)$/i.exec(request.headers.get("authorization") ?? "");
  if (!match || !expectedToken) return false;

  const sent = Buffer.from(match[1]);
  const expected = Buffer.from(expectedToken);
  // timingSafeEqual: a normal `===` stops at the first wrong character, so an attacker could guess the token
  // character by character by measuring response times. This compares in constant time.
  // (It throws when the lengths differ, hence the length check first. The length itself isn't a secret.)
  return sent.length === expected.length && timingSafeEqual(sent, expected);
}
