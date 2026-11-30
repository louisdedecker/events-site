// Calls the GET handler directly with a NextRequest (no HTTP server).
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { importEvents } from "@/lib/import/import-events";
import { resetDatabase } from "../../../../test/db";
import { GET } from "./route";

const get = (qs = "") => GET(new NextRequest(`http://localhost/api/events${qs}`));

describe("GET /api/events", () => {
  beforeAll(async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await resetDatabase();
    await importEvents({ dir: "test/fixtures/scraped" });
  });
  afterAll(() => vi.restoreAllMocks());

  it("200, a bare JSON array, cacheable for 5 minutes", async () => {
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("public, max-age=300");
    const body = await res.json();
    expect(Array.isArray(body)).toBe(true);
    expect(body).toHaveLength(4);
  });

  it("?venue=AB&language=FR is normalised to ab / fr", async () => {
    const body = await (await get("?venue=AB&language=FR")).json();
    expect(body.map((e: { title: string }) => e.title).sort()).toEqual(["Jazz Night", "Lorde (FR)"]);
  });

  it("?venue=../x gives []", async () => {
    expect(await (await get("?venue=../x")).json()).toEqual([]);
  });

  it("?category=exhibition keeps only exhibitions, ?category=nope is ignored", async () => {
    const body = await (await get("?category=exhibition")).json();
    expect(body.map((e: { category: string }) => e.category)).toEqual(["exhibition"]);
    expect(await (await get("?category=nope")).json()).toHaveLength(4);
  });

  it("?q= searches the text, ignoring case", async () => {
    const body = await (await get("?q=JAZZ")).json();
    expect(body.map((e: { title: string }) => e.title)).toEqual(["Jazz Night"]);
  });

  it("?from= / ?to= filter on the days, invalid dates are ignored", async () => {
    expect(await (await get("?from=2999-01-01&to=2999-01-31")).json()).toEqual([]);
    expect(await (await get("?from=2999-02-30&to=nope")).json()).toHaveLength(4);
  });
});
