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
    vi.stubEnv("EVENTS_API_TOKEN", "");
    expect(() => env.eventsApiToken).toThrow("Missing environment variable EVENTS_API_TOKEN");
  });

  it("returns APP_ENV, defaulting to development", () => {
    vi.stubEnv("APP_ENV", "production");
    expect(env.appEnv).toBe("production");
    vi.stubEnv("APP_ENV", undefined);
    expect(env.appEnv).toBe("development");
  });

  it("falls back to /data/shared for EVENTS_DATA_DIR", () => {
    vi.stubEnv("EVENTS_DATA_DIR", undefined);
    expect(env.eventsDataDir).toBe("/data/shared");
  });

  it("has the Umami tracker only when both variables are set (task 034)", () => {
    vi.stubEnv("UMAMI_SCRIPT_URL", "https://umami.example/script.js");
    vi.stubEnv("UMAMI_WEBSITE_ID", "");
    expect(env.umami).toBeUndefined();
    vi.stubEnv("UMAMI_WEBSITE_ID", "abc");
    expect(env.umami).toEqual({ scriptUrl: "https://umami.example/script.js", websiteId: "abc" });
    vi.stubEnv("UMAMI_SCRIPT_URL", "");
    expect(env.umami).toBeUndefined();
  });

  it("has the admin password only when ADMIN_PASSWORD is set and not empty (feature 003, M11)", () => {
    vi.stubEnv("ADMIN_PASSWORD", "");
    expect(env.adminPassword).toBeUndefined();
    vi.stubEnv("ADMIN_PASSWORD", undefined);
    expect(env.adminPassword).toBeUndefined();
    vi.stubEnv("ADMIN_PASSWORD", "s3cret");
    expect(env.adminPassword).toBe("s3cret");
  });
});
