import { afterEach, describe, expect, it, vi } from "vitest";
import { env } from "./env";

describe("env", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns a required variable when it is set", () => {
    vi.stubEnv("DATABASE_URL", "postgres://x");
    expect(env.databaseUrl).toBe("postgres://x");
  });

  it("throws a clear error when a required variable is missing", () => {
    vi.stubEnv("EVENTS_FETCH_TOKEN", "");
    expect(() => env.eventsFetchToken).toThrow("Missing environment variable EVENTS_FETCH_TOKEN");
  });

  it("falls back to /data/shared for EVENTS_DATA_DIR", () => {
    vi.stubEnv("EVENTS_DATA_DIR", undefined);
    expect(env.eventsDataDir).toBe("/data/shared");
  });
});
