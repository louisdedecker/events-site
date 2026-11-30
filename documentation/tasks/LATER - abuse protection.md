# LATER: protecting the API against abuse (REST API)

> **Status: later** (was task 007 until 2026-11-28). Not planned yet. Until then `GET /api/events` already sends
> `Cache-Control: public, max-age=300` (task 006); there is no rate limiting.

> **Update (task 027, 2026-11-30):** layer 3 exists for the MCP server only: `src/lib/rate-limit.ts`
> (`createRateLimiter`, fixed window, in memory; `clientIp` reads `X-Real-IP`, else the last `X-Forwarded-For`
> entry), used by `/api/mcp` at 60 requests / minute per IP. Reuse it for `GET /api/events` when this task is done.


> **Update (Coolify):** the VPS runs Coolify, whose built-in proxy (Traefik by default) sits in front of the app, so the nginx example below doesn't apply. The proxy-level limit becomes a Traefik `ratelimit` middleware added as custom labels on the Coolify app. The in-app limiter is unchanged. The client IP comes from `X-Forwarded-For` / `X-Real-IP` set by Traefik. To be rewritten.

## High-level overview

`GET /api/events` is public. Without limits, one script calling it in a loop could use the VPS's CPU and bandwidth,
which **n8n also needs**. We protect it with four layers, cheapest first:

| Layer | What it does | Where |
|---|---|---|
| 1. HTTP caching | browsers and CDNs reuse responses, so fewer requests reach us | `Cache-Control` header |
| 2. Reverse proxy rate limit | rejects floods per IP **before** Node.js does any work | nginx / Caddy |
| 3. In-app rate limit | safety net + clean JSON `429` errors | `src/lib/rate-limit.ts` |
| 4. Small, bounded responses | no single request can be expensive | `limit` param, mtime cache (task 006) |

Recommended limits: **60 requests / minute per IP** for `GET /api/events`, with a small burst allowance. A normal
website visitor makes 1–5 calls per page view, so a real user never gets near it.

---

## 1. HTTP caching

The data changes once a day, so a 5-minute cache costs nothing in freshness:

```ts
headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=600" }
```

- `max-age=300`: a browser re-uses the response for 5 minutes without asking again.
- `stale-while-revalidate=600`: after that, it may still show the old copy while fetching a new one in the background.
- If you later put **Cloudflare** (free plan) in front of the VPS, it can cache this too, and its DDoS protection
  comes for free. Optional, but the strongest protection for the effort.

## 2. Reverse proxy (nginx example)

If n8n is already behind nginx, add a zone for our API. `limit_req` uses the **leaky bucket** algorithm: requests
are let through at a steady rate, `burst` allows short peaks, everything above gets `429`.

```nginx
# in the http { } block: 10 MB of memory ≈ 160 000 IP addresses tracked
limit_req_zone $binary_remote_addr zone=events_api:10m rate=60r/m;

server {
    server_name events.example.com;

    location /api/ {
        limit_req zone=events_api burst=20 nodelay;
        limit_req_status 429;

        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;      # the app reads the client IP from here
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }

    location / {
        proxy_pass http://127.0.0.1:3000;            # website: no API limit
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

With **Caddy**, rate limiting needs a plugin (`caddy-ratelimit`). In that case rely on layer 3.

## 3. In-app rate limiter

A **fixed window** counter per IP, kept in memory. It's simple, and fine for **one** Node process on one VPS.
If we ever run several instances, the counters must move to a shared store (Redis, or a PostgreSQL table).

`src/lib/rate-limit.ts`:

```ts
interface Bucket { count: number; resetAt: number }

export function createRateLimiter({ limit, windowMs }: { limit: number; windowMs: number }) {
  const buckets = new Map<string, Bucket>();

  // Clean up old entries now and then so the Map doesn't grow forever.
  setInterval(() => {
    const now = Date.now();
    for (const [key, b] of buckets) if (b.resetAt <= now) buckets.delete(key);
  }, windowMs).unref();

  return function check(key: string) {
    const now = Date.now();
    let b = buckets.get(key);
    if (!b || b.resetAt <= now) {
      b = { count: 0, resetAt: now + windowMs };
      buckets.set(key, b);
    }
    b.count++;
    return {
      allowed: b.count <= limit,
      remaining: Math.max(0, limit - b.count),
      retryAfterSec: Math.ceil((b.resetAt - now) / 1000),
    };
  };
}

/** Client IP. Only trust X-Real-IP because OUR proxy sets it; a client could fake X-Forwarded-For. */
export function clientIp(request: Request): string {
  return request.headers.get("x-real-ip") ?? "unknown";
}
```

Use it in `src/app/api/events/route.ts`:

```ts
import { clientIp, createRateLimiter } from "@/lib/rate-limit";

const limiter = createRateLimiter({ limit: 60, windowMs: 60_000 }); // module scope = shared by all requests

export async function GET(request: NextRequest) {
  const rl = limiter(clientIp(request));
  if (!rl.allowed) {
    return Response.json(
      { error: "Too many requests" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }
  // … existing code from task 006
}
```

> **Security note:** the `X-Real-IP` header is only trustworthy if port 3000 is **not** reachable from the internet
> (only nginx may reach it). In task 008, bind the app to `127.0.0.1` or keep it inside a Docker network.

## 4. Bounded responses

- A request costs 2 indexed SQL queries (task 006), and with `Cache-Control: max-age=300` repeat visitors don't even
  reach us. If the database ever becomes the bottleneck, add a small in-memory cache per `(language, venue)` that the
  import clears when it finishes.
- Optional `limit` / `offset` query params (default: everything, to stay compatible with the n8n endpoint), with a
  maximum such as 1000.
- **CORS**: by default browsers on other sites can't read our JSON with `fetch`. Keep it that way unless a known
  front-end needs it: then allow only that origin, never `*`.

## What about API keys?

If one day other people consume the API, give each one a key (`?apiKey=` or `Authorization` header) and rate-limit
per key instead of per IP. That's not needed now.

---

## Done when

- [ ] Responses carry `Cache-Control`
- [ ] The 61st request within a minute from the same IP returns `429` with `Retry-After`
      (test: `for i in $(seq 70); do curl -s -o /dev/null -w "%{http_code}\n" localhost:3000/api/events; done | sort | uniq -c`)
- [ ] The proxy rate limit is configured on the VPS (task 008)
- [ ] Unit test for `createRateLimiter` (use `vi.useFakeTimers()` to move time forward)
