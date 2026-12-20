// The MCP endpoint and the user's account (feature 005): who may call what, with tokens signed by our own OAuth server
// and the test database. How an app gets such a token: src/lib/login/oauth.test.ts.
import { inspect } from "node:util";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/db";
import { oauthClients, oauthConsents, users } from "@/db/schema";
import { importEvents } from "@/lib/import/import-events";
import { getAuth } from "@/lib/login/auth";
import { setArtistReaction } from "@/lib/your-artists/artist-lists";
import { resetDatabase } from "../../../../test/db";
import { GET, POST } from "./route";

const SITE = "http://localhost:3000";
const MCP = `${SITE}/api/mcp`;
const APP = "https://claude.ai/oauth/mcp-oauth-client-metadata";
const METADATA = `resource_metadata="${SITE}/.well-known/oauth-protected-resource/api/mcp"`;

const tool = (name: string, args: object = {}, id = 1) => ({
  jsonrpc: "2.0",
  id,
  method: "tools/call",
  params: { name, arguments: args },
});
const LIST = { jsonrpc: "2.0", id: 1, method: "tools/list" };

/** Reads the answer to the end: it is a stream, sent while the tools still run. A test that only looks at the status would
 *  leave a query running, which blocks the next test's resetDatabase() ("deadlock detected"). */
async function post(body: unknown, headers: Record<string, string> = {}) {
  const response = await POST(
    new Request(MCP, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
  return new Response((await response.text()) || null, response);
}
const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

/** The messages of an answer: plain JSON, or Server-Sent Events. */
async function messages(response: Response) {
  const text = await response.text();
  const data = text.split("\n").filter((l) => l.startsWith("data: ")).map((l) => JSON.parse(l.slice(6)));
  return data.length > 0 ? data : [JSON.parse(text)].flat();
}
/** The JSON a tool answered with. */
async function toolResult(response: Response) {
  expect(response.status).toBe(200);
  return JSON.parse((await messages(response))[0].result.content[0].text);
}

async function signToken(userId: string, change: Record<string, unknown> = {}) {
  const now = Math.floor(Date.now() / 1000);
  const payload = { sub: userId, azp: APP, aud: MCP, iss: `${SITE}/api/auth`, scope: "marks", iat: now, exp: now + 3600, ...change };
  return (await getAuth().api.signJWT({ body: { payload } })).token;
}

/** What "Allow" leaves in the database. */
async function allow(userId: string, createdAt = new Date()) {
  await getDb().insert(oauthConsents).values({ id: `${userId}-consent`, userId, clientId: APP, scopes: ["marks"], createdAt });
}
async function addUser(id: string) {
  await getDb().insert(users).values({ id, email: `${id}@example.be`, name: "" });
}

let ip = 0;
beforeEach(async () => {
  vi.restoreAllMocks();
  for (const level of ["log", "warn"] as const) vi.spyOn(console, level).mockImplementation(() => {});
  await resetDatabase();
  await getDb().insert(oauthClients).values({ id: "app", clientId: APP, redirectUris: [] });
  await addUser("ann");
  await allow("ann");
  ip++;
});
/** Another address per test, so the rate limit of one doesn't touch the next. */
const from = () => ({ "x-real-ip": `198.51.100.${ip}` });

describe("without a token", () => {
  it("searching works", async () => {
    expect(await toolResult(await post(tool("search_events"), from()))).toMatchObject({ total: 0 });
    expect((await post(tool("list_venues"), from())).status).toBe(200);
  });

  it("a personal tool: 401, with where to log in, for Claude (header) and ChatGPT (answer)", async () => {
    const response = await post(tool("list_my_artists", {}, 7), from());
    expect(response.status).toBe(401);
    expect(response.headers.get("www-authenticate")).toBe(`Bearer ${METADATA}, scope="marks"`);
    const [answer] = await messages(response);
    expect(answer).toMatchObject({ jsonrpc: "2.0", id: 7, result: { isError: true } });
    const [challenge] = answer.result._meta["mcp/www_authenticate"];
    expect(challenge).toContain(METADATA);
    expect(challenge).toMatch(/error="insufficient_scope", error_description="[^"]+"/);
  });

  it("the website's login cookie is not enough", async () => {
    expect((await post(tool("list_my_artists"), { ...from(), cookie: "better-auth.session_token=x" })).status).toBe(401);
  });

  it("a user id in the arguments is ignored", async () => {
    expect((await post(tool("list_my_artists", { userId: "ann" }), from())).status).toBe(401);
  });

  it.each([
    ["search_events", { show: "interested" }],
    ["search_events", { show: "new" }],
    ["search_events", { show: "seen" }],
    ["search_events", { show: "liked" }],
    ["search_events", { show: "disliked" }],
    ["search_events", { sort: "for-you" }],
    ["mark_event", { id: "ab:lorde", mark: "seen" }],
    ["react_to_artist", { artist: "Zaz", reaction: "like" }],
  ])("%s with %j: 401", async (name, args) => {
    expect((await post(tool(name, args), from())).status).toBe(401);
  });

  it("sorted by date, or a wrong `show`: no login asked", async () => {
    expect((await post(tool("search_events", { sort: "date" }), from())).status).toBe(200);
    expect((await post(tool("search_events", { show: "nope" }), from())).status).toBe(200); // the tool explains it
  });

  it("a batch with one personal call: 401 for all of it, an answer per request", async () => {
    const notification = { jsonrpc: "2.0", method: "notifications/initialized" };
    const response = await post([tool("list_venues", {}, 1), notification, tool("list_my_artists", {}, 2)], from());
    expect(response.status).toBe(401);
    expect((await messages(response)).map((m) => m.id)).toEqual([1, 2]);
    expect((await post([tool("list_venues", {}, 1), tool("search_events", {}, 2)], from())).status).toBe(200);
  });

  it("the 2026-07-28 protocol: the same", async () => {
    const modern = (name: string) => {
      const call = tool(name);
      const _meta = {
        "io.modelcontextprotocol/protocolVersion": "2026-07-28",
        "io.modelcontextprotocol/clientInfo": { name: "test", version: "1" },
        "io.modelcontextprotocol/clientCapabilities": {},
      };
      return { ...call, params: { ...call.params, _meta } };
    };
    const headers = (name: string) => ({
      "mcp-protocol-version": "2026-07-28",
      "mcp-method": "tools/call",
      "mcp-name": name,
    });
    expect((await post(modern("list_my_artists"), { ...from(), ...headers("list_my_artists") })).status).toBe(401);
    expect((await post(modern("list_venues"), { ...from(), ...headers("list_venues") })).status).toBe(200);
    const token = bearer(await signToken("ann"));
    const mine = await post(modern("list_my_artists"), { ...token, ...headers("list_my_artists") });
    expect(await toolResult(mine)).toEqual({ liked: [], disliked: [] });
  });

  it("not JSON: the MCP's own error, no crash", async () => {
    expect((await post("{nope", from())).status).toBe(400);
    expect((await GET(new Request(MCP, { headers: from() }))).status).toBe(405);
  });

  it("tools/list says which tools need an account", async () => {
    const [{ result }] = await messages(await post(LIST, from()));
    const schemes = Object.fromEntries(
      result.tools.map((t: { name: string; _meta: { securitySchemes: { type: string }[] } }) => [
        t.name,
        t._meta.securitySchemes.map((s) => s.type),
      ]),
    );
    expect(schemes).toEqual({
      search_events: ["noauth", "oauth2"],
      get_event: ["noauth", "oauth2"],
      get_event_songs: ["noauth", "oauth2"],
      list_venues: ["noauth"],
      list_my_artists: ["oauth2"],
      mark_event: ["oauth2"],
      react_to_artist: ["oauth2"],
    });
  });
});

describe("with a token", () => {
  it("list_my_artists: the lists of the token's user, not of another one", async () => {
    await addUser("bob");
    await allow("bob");
    await setArtistReaction("ann", "Zaz", "like");
    await setArtistReaction("ann", "Étienne de Crécy", "like");
    await setArtistReaction("ann", "Lorde", "dislike");
    await setArtistReaction("bob", "Stromae", "like");
    const ann = await post(tool("list_my_artists", { userId: "bob" }), bearer(await signToken("ann")));
    expect(await toolResult(ann)).toEqual({ liked: ["Étienne de Crécy", "Zaz"], disliked: ["Lorde"] });
    const bob = await post(tool("list_my_artists"), bearer(await signToken("bob")));
    expect(await toolResult(bob)).toEqual({ liked: ["Stromae"], disliked: [] });
  });

  it("marks and artists: written for the token's user, found back by the search", async () => {
    await importEvents({ dir: "test/fixtures/scraped" });
    await addUser("bob");
    await allow("bob");
    const ann = bearer(await signToken("ann"));
    const bob = bearer(await signToken("bob"));
    const marked = await toolResult(await post(tool("mark_event", { id: "ab:jazz-night", mark: "interested", userId: "bob" }), ann));
    expect(marked.marks.interested).toBe(true);
    const liked = await toolResult(await post(tool("react_to_artist", { eventId: "ab:lorde", reaction: "like" }), ann));
    expect(liked).toEqual({ artist: "Lorde", reaction: "like" });

    const ids = async (args: object, token: typeof ann) =>
      (await toolResult(await post(tool("search_events", args), token))).events.map((e: { id: string }) => e.id);
    expect(await ids({ show: "interested" }, ann)).toEqual(["ab:jazz-night"]);
    expect(await ids({ limit: 2 }, ann)).toEqual(["ab:jazz-night", "ab:lorde"]); // "for you" by default
    expect(await ids({ show: "interested" }, bob)).toEqual([]);
    const one = await toolResult(await post(tool("get_event", { id: "ab:lorde" }), ann));
    expect(one.marks).toEqual({ interested: false, seen: false, artist: { name: "Lorde", reaction: "like" } });
  });

  it("no artist of a reaction in the log, also when the database refuses it", async () => {
    await importEvents({ dir: "test/fixtures/scraped" });
    const spies = (["log", "warn", "error"] as const).map((level) => vi.spyOn(console, level).mockImplementation(() => {}));
    for (const spy of spies) spy.mockClear(); // what the import wrote
    const token = bearer(await signToken("ann"));
    const react = async (args: object) =>
      (await messages(await post(tool("react_to_artist", { reaction: "like", ...args }), token)))[0].result;
    expect((await react({ artist: "Zaz" })).isError).toBeFalsy();
    expect((await react({ eventId: "ab:lorde" })).isError).toBeFalsy();
    expect((await react({ eventId: "ab:lorde-gone" })).isError).toBe(true);
    expect((await react({ eventId: "trix:expo-posters" })).isError).toBe(true);
    // PostgreSQL has no \0 in a text: a query that really fails, with the name in its values
    expect((await react({ artist: "Zaz\0" })).content[0].text).toContain("unavailable");
    const logged = spies.flatMap((spy) => spy.mock.calls.flat()).map((v) => inspect(v)).join("\n");
    expect(logged.match(/\[mcp\] react_to_artist/g)).toHaveLength(5);
    expect(logged).not.toMatch(/zaz|lorde|expo-posters|\bann\b/i);
  });

  it("searching works too", async () => {
    expect((await post(tool("search_events"), bearer(await signToken("ann")))).status).toBe(200);
  });

  const past = Math.floor(Date.now() / 1000) - 7200;
  it.each<[string, () => Promise<string>]>([
    ["expired", () => signToken("ann", { iat: past, exp: past + 3600 })],
    ["for another site", () => signToken("ann", { aud: "https://other.example/api/mcp" })],
    ["from another issuer", () => signToken("ann", { iss: "https://other.example" })],
    ["without the scope", () => signToken("ann", { scope: "offline_access" })],
    ["of an app that isn't connected", () => signToken("ann", { azp: "https://other.example/app.json" })],
    ["of an unknown user", () => signToken("nobody")],
    [
      "with a changed user",
      async () => {
        const [header, , signature] = (await signToken("ann")).split(".");
        const [, content] = (await signToken("bob")).split(".");
        return [header, content, signature].join(".");
      },
    ],
    ["that isn't a token", async () => "nonsense"],
  ])("a token %s: 401 for every call, also the open ones", async (_what, makeToken) => {
    const headers = { ...from(), ...bearer(await makeToken()) };
    for (const body of [tool("search_events"), LIST, tool("list_my_artists")]) {
      const response = await post(body, headers);
      expect(response.status).toBe(401);
      const header = response.headers.get("www-authenticate");
      expect(header).toContain('error="invalid_token"');
      expect(header).toContain(METADATA);
    }
  });

  it("another way of logging in (Basic): 401", async () => {
    expect((await post(LIST, { ...from(), authorization: "Basic YTpi" })).status).toBe(401);
  });

  it("disconnected: the token stops working at once, also after connecting again", async () => {
    const old = bearer(await signToken("ann", { iat: Math.floor(Date.now() / 1000) - 60 }));
    await getDb().update(oauthConsents).set({ createdAt: new Date(Date.now() - 120_000) });
    expect((await post(tool("list_my_artists"), old)).status).toBe(200);
    await getDb().delete(oauthConsents).where(eq(oauthConsents.userId, "ann"));
    expect((await post(tool("list_my_artists"), old)).status).toBe(401);
    await allow("ann");
    expect((await post(tool("list_my_artists"), old)).status).toBe(401);
    expect((await post(tool("list_my_artists"), bearer(await signToken("ann")))).status).toBe(200);
  });

  it("account deleted: 401", async () => {
    const token = bearer(await signToken("ann"));
    await getDb().delete(users);
    expect((await post(LIST, token)).status).toBe(401);
  });

  it("database down: 503, not 401 (the user would be asked to connect again for nothing)", async () => {
    const token = bearer(await signToken("ann"));
    await post(LIST, token); // the signing keys are in memory now
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(getDb(), "select").mockImplementation(() => {
      throw new Error("database down");
    });
    expect((await post(LIST, token)).status).toBe(503);
  });

  it("no token and no user id in the log", async () => {
    const log = vi.spyOn(console, "log");
    const token = await signToken("ann");
    const response = await post(tool("list_my_artists"), bearer(token));
    expect(response.status, await response.text()).toBe(200);
    const logged = JSON.stringify(log.mock.calls);
    expect(logged).toContain("list_my_artists");
    expect(logged).not.toContain(token);
    expect(logged).not.toContain("ann");
  });
});

describe("rate limit", () => {
  it("counts per user with an account, per address without", async () => {
    await addUser("bob");
    await allow("bob");
    const address = from(); // claude.ai: many users, one address
    const ann = { ...address, ...bearer(await signToken("ann")) };
    const bob = { ...address, ...bearer(await signToken("bob")) };
    // ann's earlier tests counted too: go on until she is stopped
    let response = await post(LIST, ann);
    for (let i = 0; i < 60 && response.status === 200; i++) response = await post(LIST, ann);
    expect(response.status).toBe(429);
    expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await post(LIST, { ...ann, "x-real-ip": "192.0.2.1" })).status).toBe(429); // another address: same user
    expect((await post(LIST, bob)).status).toBe(200);
    expect((await post(LIST, address)).status).toBe(200);
  });

  it("refused tokens count for the address", async () => {
    const headers = { ...from(), ...bearer("nonsense") };
    for (let i = 0; i < 60; i++) expect((await post(LIST, headers)).status).toBe(401);
    expect((await post(LIST, headers)).status).toBe(429);
  });
});
