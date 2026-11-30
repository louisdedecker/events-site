import { describe, expect, it } from "vitest";
import { clientIp, createRateLimiter } from "./rate-limit";

describe("createRateLimiter", () => {
  it("lets `max` requests through per window, per key, then answers retryAfter", () => {
    const limiter = createRateLimiter({ max: 2, windowMs: 60_000 });
    expect(limiter.take("a", 0)).toEqual({ ok: true });
    expect(limiter.take("a", 1_000)).toEqual({ ok: true });
    expect(limiter.take("a", 15_000)).toEqual({ ok: false, retryAfter: 45 });
    expect(limiter.take("b", 15_000)).toEqual({ ok: true }); // another IP has its own count
  });

  it("starts counting again when the window is over", () => {
    const limiter = createRateLimiter({ max: 1, windowMs: 60_000 });
    expect(limiter.take("a", 0).ok).toBe(true);
    expect(limiter.take("a", 59_999).ok).toBe(false);
    expect(limiter.take("a", 60_000).ok).toBe(true);
  });
});

describe("clientIp", () => {
  it("prefers X-Real-IP, else the LAST X-Forwarded-For entry (the one the proxy added), else 'local'", () => {
    expect(clientIp(new Headers({ "x-real-ip": "1.1.1.1", "x-forwarded-for": "9.9.9.9" }))).toBe("1.1.1.1");
    expect(clientIp(new Headers({ "x-forwarded-for": "6.6.6.6 (faked), 2.2.2.2" }))).toBe("2.2.2.2");
    expect(clientIp(new Headers())).toBe("local");
  });
});
