// The MCP endpoint over its real protocol: JSON-RPC messages POSTed to the handler (no HTTP server), the way an
// MCP client (Claude, the MCP Inspector) talks to it. The tools' logic is tested in src/lib/mcp/.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { importEvents } from "@/lib/import/import-events";
import { resetDatabase } from "../../../../test/db";
import { POST } from "./route";

let nextId = 1;

/** Sends one JSON-RPC request; the answer comes as a Server-Sent Event: `event: message` + `data: {json}`. */
async function rpc(method: string, params?: unknown) {
  const res = await POST(
    new Request("http://localhost/api/mcp", {
      method: "POST",
      // a client must accept both: the server may answer with plain JSON or with an event stream
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: nextId++, method, params }),
    }),
  );
  expect(res.status).toBe(200);
  const text = await res.text();
  const data = text.split("\n").find((l) => l.startsWith("data: "));
  return JSON.parse(data ? data.slice(6) : text);
}

/** tools/call → the tool's result, its JSON text parsed. */
async function call(name: string, args: Record<string, unknown> = {}) {
  const { result } = await rpc("tools/call", { name, arguments: args });
  return { isError: result.isError ?? false, text: result.content[0].text as string };
}

describe("POST /api/mcp", () => {
  beforeAll(async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "log").mockImplementation(() => {}); // the route logs every call
    await resetDatabase();
    await importEvents({ dir: "test/fixtures/scraped" });
  });
  afterAll(() => vi.restoreAllMocks());

  it("initialize: the server's name, and instructions for the model", async () => {
    const { result } = await rpc("initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "test", version: "1" },
    });
    expect(result.serverInfo.name).toBe("bel-events");
    expect(result.instructions).toContain("search_events");
    // the venues come from the database (task 030)
    expect(result.instructions).toContain("Venues: Brussels: Ancienne Belgique, Botanique; Antwerp: Trix.");
  });

  it("tools/list: the 6 tools, two of them writing, with a JSON Schema made from zod", async () => {
    const { result } = await rpc("tools/list");
    const tools = result.tools as { name: string; inputSchema: { properties?: object }; annotations: object }[];
    expect(tools.map((t) => t.name)).toEqual([
      "search_events", "get_event", "list_venues", "list_my_artists", "mark_event", "react_to_artist",
    ]);
    expect((tools[0] as unknown as { description: string }).description).toContain("(Brussels, Antwerp)");
    const writing = ["mark_event", "react_to_artist"];
    for (const t of tools) expect(t.annotations).toMatchObject({ readOnlyHint: !writing.includes(t.name) });
    expect(Object.keys(tools[0].inputSchema.properties ?? {})).toEqual(
      expect.arrayContaining(["q", "category", "venue", "city", "from", "to", "show", "sort", "language", "limit", "offset"]),
    );
  });

  it("search_events → get_event: the chain a model follows", async () => {
    const venues = JSON.parse((await call("list_venues")).text);
    expect(venues.venues.map((v: { code: string }) => v.code)).toContain("ab");
    const found = JSON.parse((await call("search_events", { venue: "ab", q: "lorde" })).text);
    expect(found.total).toBe(1);
    const one = JSON.parse((await call("get_event", { id: found.events[0].id })).text);
    expect(one.title).toBe("Lorde");
  });

  it("event cards (task 031, MCP Apps): the tools point to the page, the page is a resource with its CSP", async () => {
    const { result } = await rpc("tools/list");
    const ui = (name: string) => result.tools.find((t: { name: string }) => t.name === name)._meta?.ui;
    expect(ui("search_events")).toEqual({ resourceUri: "ui://bel-events/event-cards.html" });
    expect(ui("get_event")).toEqual({ resourceUri: "ui://bel-events/event-cards.html" });
    expect(ui("list_venues")).toBeUndefined();

    const page = (await rpc("resources/read", { uri: "ui://bel-events/event-cards.html" })).result.contents[0];
    expect(page.mimeType).toBe("text/html;profile=mcp-app");
    expect(page.text).toContain('<div id="root">');
    expect(page._meta.ui.csp.resourceDomains).toEqual(["https://www.abconcerts.be"]); // the fixtures' images

    // the data twice: short JSON text for the model, structuredContent for the page, with what the cells need in `ui`
    const { result: found } = await rpc("tools/call", { name: "search_events", arguments: { q: "lorde" } });
    const { ui: forPage, ...same } = found.structuredContent;
    expect(same).toEqual(JSON.parse(found.content[0].text));
    expect(forPage).toMatchObject({
      account: false,
      language: "en",
      connectUrl: expect.stringMatching(/^http.*\/en\/connect-ai$/),
      search: { q: "lorde", language: "en" },
      cards: [{ id: "ab:lorde", artist: "Lorde", tags: ["Pop", "Indie"], soldOut: true }],
    });
    expect(found.content[0].text).not.toContain("cards");
    const { result: one } = await rpc("tools/call", { name: "get_event", arguments: { id: "ab:lorde", language: "fr" } });
    expect(one.structuredContent.ui).toMatchObject({ language: "fr", cards: [{ id: "ab:lorde" }] });
    expect(found.structuredContent.events[0].thumbnail).toContain("lorde-small.jpg");
    const { result: venues } = await rpc("tools/call", { name: "list_venues", arguments: {} });
    expect(venues.structuredContent).toBeUndefined(); // no cards for list_venues
  });

  it("an unknown venue or id: a result with isError and a hint, not a crash", async () => {
    expect(await call("search_events", { venue: "nope" })).toMatchObject({ isError: true });
    const r = await call("get_event", { id: "nope" });
    expect(r.isError).toBe(true);
    expect(r.text).toContain("search_events");
  });

  it("rate limit: the 61st request in a minute from one IP gets 429 + Retry-After", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const ping = () =>
      POST(
        new Request("http://localhost/api/mcp", {
          method: "POST",
          headers: { "content-type": "application/json", accept: "application/json, text/event-stream", "x-real-ip": "203.0.113.7" },
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" }),
        }),
      );
    for (let i = 0; i < 60; i++) expect((await ping()).status).toBe(200);
    const res = await ping();
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
  });

  it("invalid arguments are rejected before our code runs", async () => {
    const r = await rpc("tools/call", { name: "search_events", arguments: { from: "tomorrow" } });
    // depending on the SDK, an error result or a JSON-RPC error: either way, not a success
    expect(r.error ?? r.result?.isError).toBeTruthy();
  });
});
