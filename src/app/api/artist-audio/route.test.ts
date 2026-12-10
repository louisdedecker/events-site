// The route only checks the name, rate-limits and calls the chain (its logic is tested in src/lib/previews/).
// The upstream calls are replaced: no request leaves the machine.
import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/previews/cached-json", () => ({
  cachedJson: vi.fn(async (url: string) =>
    url.includes("api.deezer.com") ? { data: [{ id: 7, name: "Korn", nb_fan: 1, nb_album: 1 }] } : {},
  ),
}));

const { GET } = await import("./route");
const get = (query: string) => GET(new NextRequest(`http://localhost/api/artist-audio${query}`));

describe("GET /api/artist-audio", () => {
  it("400 without a name", async () => {
    expect((await get("")).status).toBe(400);
    expect((await get("?name=%20%20")).status).toBe(400);
  });

  it("answers the chain's result, cacheable", async () => {
    const res = await get("?name=Korn");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("max-age=86400");
    expect(await res.json()).toMatchObject({ source: "deezer", deezerArtistId: 7 });
  });
});
