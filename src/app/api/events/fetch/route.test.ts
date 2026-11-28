// Calls the route handler directly (no HTTP server): POST(request) → Response.
import { beforeEach, describe, expect, it } from "vitest";
import { countRows, resetDatabase } from "../../../../../test/db";
import { POST } from "./route";

const post = (authorization?: string) =>
  POST(
    new Request("http://localhost/api/events/fetch", {
      method: "POST",
      headers: authorization ? { authorization } : {},
    }),
  );

describe("POST /api/events/fetch", () => {
  beforeEach(resetDatabase);

  it("401 without a token or with a wrong one, and writes nothing", async () => {
    for (const res of [await post(), await post("Bearer wrong")]) {
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "Unauthorized" });
    }
    expect((await countRows()).events).toBe(0);
  });

  it("200 with the token (from .env.test), returns the counts", async () => {
    const res = await post(`Bearer ${process.env.EVENTS_FETCH_TOKEN}`);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ files: 4, events: 4, skippedEvents: 1 });
  });
});
