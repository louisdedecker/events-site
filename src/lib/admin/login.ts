// What happens when the admin password form is sent (feature 003, M12, M13), without Next.js: the Server Action
// (src/app/[locale]/admin/actions.ts) reads the IP and sets the cookie; the rules below are unit tested.
// Every try counts toward the limit, the right password too: after 5 tries a guesser waits, whatever they send.
import { createRateLimiter } from "@/lib/rate-limit";
import { checkPassword } from "./session";

export type AdminLoginResult = "ok" | "wrong" | "tooMany";

type Deps = {
  check: (sent: unknown) => boolean;
  limiter: ReturnType<typeof createRateLimiter>;
};

/** M13: 5 tries per minute per IP. In memory, per container (§Limits). */
const loginLimiter = createRateLimiter({ max: 5, windowMs: 60_000 });

export function tryAdminLogin(
  password: unknown,
  ip: string,
  { check, limiter }: Deps = { check: (sent) => checkPassword(sent), limiter: loginLimiter },
): AdminLoginResult {
  if (!limiter.take(ip).ok) return "tooMany";
  return check(password) ? "ok" : "wrong";
}
