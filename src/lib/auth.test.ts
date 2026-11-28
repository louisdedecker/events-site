import { afterEach, describe, expect, it, vi } from "vitest";
import { hasValidToken } from "./auth";

const withAuth = (value?: string) =>
  new Request("http://localhost/api/events/fetch", {
    method: "POST",
    headers: value === undefined ? {} : { authorization: value },
  });

describe("hasValidToken", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("accepts the right Bearer token (case-insensitive scheme)", () => {
    vi.stubEnv("EVENTS_FETCH_TOKEN", "secret-token");
    expect(hasValidToken(withAuth("Bearer secret-token"))).toBe(true);
    expect(hasValidToken(withAuth("bearer secret-token"))).toBe(true);
  });

  it("rejects a missing header, a wrong token, a token without 'Bearer', a token of another length", () => {
    vi.stubEnv("EVENTS_FETCH_TOKEN", "secret-token");
    expect(hasValidToken(withAuth())).toBe(false);
    expect(hasValidToken(withAuth("Bearer secret-tokeX"))).toBe(false);
    expect(hasValidToken(withAuth("secret-token"))).toBe(false);
    expect(hasValidToken(withAuth("Bearer secret"))).toBe(false);
    expect(hasValidToken(withAuth("Bearer "))).toBe(false);
  });
});
