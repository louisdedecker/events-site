// A small in-memory rate limiter per client IP or per user (task 027, layer 3 of "abuse protection.md"): first used by
// the MCP server (/api/mcp, open to everyone, task 024). In memory is enough for ONE container on Coolify; with several
// instances each would count separately (then: Redis, or the Traefik `ratelimit` middleware in front).

/**
 * Fixed window: each key may make `max` requests per `windowMs`; the count starts again when the window is over.
 * Simpler than a sliding window or a token bucket, and good enough against a script calling in a loop.
 */
export function createRateLimiter({ max, windowMs }: { max: number; windowMs: number }) {
  const windows = new Map<string, { start: number; count: number }>();

  return {
    /** Counts one request for `key`. `ok: false` = over the limit, retry in `retryAfter` seconds. */
    take(key: string, now = Date.now()): { ok: true } | { ok: false; retryAfter: number } {
      // forget the windows that are over, so the map doesn't grow forever (one entry per IP seen recently)
      if (windows.size > 10_000) {
        for (const [k, w] of windows) if (now - w.start >= windowMs) windows.delete(k);
      }
      const w = windows.get(key);
      if (!w || now - w.start >= windowMs) {
        windows.set(key, { start: now, count: 1 });
        return { ok: true };
      }
      if (w.count >= max) return { ok: false, retryAfter: Math.ceil((w.start + windowMs - now) / 1000) };
      w.count++;
      return { ok: true };
    },
  };
}

/**
 * The client's IP behind Coolify's proxy (Traefik). Traefik sets X-Real-IP to the address that connected to it, and
 * APPENDS that address to X-Forwarded-For: the first entries of X-Forwarded-For come from the client and can be
 * faked, the last one can't. No header (dev, tests): "local".
 */
export function clientIp(headers: Headers): string {
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = headers.get("x-forwarded-for")?.split(",").map((s) => s.trim()).filter(Boolean);
  return forwarded?.at(-1) ?? "local";
}
