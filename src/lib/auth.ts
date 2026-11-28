import { timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

/** True when the request has `Authorization: Bearer <EVENTS_FETCH_TOKEN>`. */
export function hasValidToken(request: Request): boolean {
  const match = /^Bearer\s+(\S+)$/i.exec(request.headers.get("authorization") ?? "");
  if (!match) return false;

  const sent = Buffer.from(match[1]);
  const expected = Buffer.from(env.eventsFetchToken);
  // timingSafeEqual: a normal `===` stops at the first wrong character, so an attacker could guess the token
  // character by character by measuring response times. This compares in constant time.
  // (It throws when the lengths differ, hence the length check first. The length itself isn't a secret.)
  return sent.length === expected.length && timingSafeEqual(sent, expected);
}
