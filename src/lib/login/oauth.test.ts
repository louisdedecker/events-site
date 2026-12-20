// Integration test (feature 005): our OAuth server against the test database, without a browser. The requests go through
// the same route handlers as in the app. Only the download of an AI app's metadata document is replaced: the documents
// below are copies of the real ones (2026-12-20).
import { createHash, randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { connection } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/db";
import { authSessions, oauthAccessTokens, oauthClients, oauthConsents, oauthRefreshTokens, users } from "@/db/schema";
import type { Mail } from "@/lib/mail";
import { resetDatabase } from "../../../test/db";

// "wait for a real request": only works inside Next.js (the .well-known routes, oauth-metadata.ts)
vi.mock("next/server", async (original) => ({ ...(await original<object>()), connection: vi.fn(async () => {}) }));

const CLAUDE = {
  client_id: "https://claude.ai/oauth/mcp-oauth-client-metadata",
  client_name: "Claude",
  client_uri: "https://claude.ai",
  redirect_uris: ["https://claude.ai/api/mcp/auth_callback"],
  grant_types: ["authorization_code", "refresh_token", "urn:ietf:params:oauth:grant-type:jwt-bearer"],
  response_types: ["code"],
  token_endpoint_auth_method: "none",
};
const CLAUDE_CODE = {
  client_id: "https://claude.ai/oauth/claude-code-client-metadata",
  client_name: "Claude Code",
  client_uri: "https://claude.ai",
  redirect_uris: ["http://localhost/callback", "http://127.0.0.1/callback"],
  grant_types: ["authorization_code", "refresh_token"],
  response_types: ["code"],
  application_type: "native",
  token_endpoint_auth_method: "none",
};
const CHATGPT = {
  client_id: "https://chatgpt.com/oauth/client.json",
  client_uri: "https://chatgpt.com/",
  client_ip_ranges_uri: "https://openai.com/chatgpt-connectors-oauth.json",
  redirect_uris: ["https://chatgpt.com/connector_platform_oauth_redirect"],
  client_name: "ChatGPT",
  logo_uri: "https://persistent.oaistatic.com/sonic/misc/openai-logo.png",
  token_endpoint_auth_method: "private_key_jwt",
  token_endpoint_auth_methods_supported: ["none", "private_key_jwt"],
  grant_types: ["authorization_code", "refresh_token", "urn:ietf:params:oauth:grant-type:jwt-bearer"],
  response_types: ["code"],
  token_endpoint_auth_signing_alg: "RS256",
  jwks_uri: "https://chatgpt.com/oauth/jwks.json",
};
type App = { client_id: string; redirect_uris: string[] };

vi.mock("@better-auth/cimd/node", () => ({
  fetchClientMetadataResource: async (input: string | URL | Request) => {
    const url = input instanceof Request ? input.url : String(input);
    const document = [CLAUDE, CLAUDE_CODE, CHATGPT].find((app) => app.client_id === url);
    return document ? Response.json(document) : new Response(null, { status: 404 });
  },
}));
const sent: Mail[] = [];
vi.mock("@/lib/mail", () => ({ sendMail: async (mail: Mail) => void sent.push(mail) }));

const { getAuth } = await import("./auth");
const { readConnectRequest } = await import("./connect-request");
const { disconnectApp, getConnectedApps } = await import("./connected-apps");
const authRoute = await import("@/app/api/auth/[...all]/route");
const authorizationServer = await import("@/app/.well-known/oauth-authorization-server/api/auth/route");
const mcpRoute = await import("@/app/api/mcp/route");
const protectedResource = await import("@/app/.well-known/oauth-protected-resource/api/mcp/route");
const protectedResourceRoot = await import("@/app/.well-known/oauth-protected-resource/route");

const SITE = "http://localhost:3000";
const ISSUER = `${SITE}/api/auth`;
const MCP = `${SITE}/api/mcp`;
const EMAIL = "louis@example.be";

/** What a signed token (JWT) says: header.content.signature, the content is readable by anyone. */
const decodeJwt = (token: string) => JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());

/** Logs in with a magic link, returns the browser's cookie. */
async function login(email = EMAIL) {
  const headers = new Headers();
  await getAuth().api.signInMagicLink({ body: { email }, headers });
  const token = new URL(/http\S+/.exec(sent.at(-1)!.text)![0]).searchParams.get("token")!;
  const { headers: answer } = await getAuth().api.magicLinkVerify({ query: { token }, headers, returnHeaders: true });
  return answer.getSetCookie().map((cookie) => cookie.split(";")[0]).join("; ");
}

/** What the AI app does first: send the user to our authorize address. */
async function authorize(app: App, cookie: string | undefined, change: Record<string, string> = {}) {
  const verifier = randomBytes(32).toString("base64url");
  const params = new URLSearchParams({
    response_type: "code",
    client_id: app.client_id,
    redirect_uri: app.redirect_uris[0],
    scope: "marks offline_access",
    state: "state-1",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    resource: MCP,
    ...change,
  });
  if (change.resource === "") params.delete("resource"); // an app that doesn't name /api/mcp
  const response = await authRoute.GET(
    new Request(`${ISSUER}/oauth2/authorize?${params}`, { headers: { accept: "text/html", ...(cookie && { cookie }) } }),
  );
  return { response, location: response.headers.get("location"), verifier };
}

/** The click on "Allow" or "Cancel": returns the address the browser goes to. */
async function answerRequest(location: string, cookie: string, accept: boolean) {
  const response = await authRoute.POST(
    new Request(`${ISSUER}/oauth2/consent`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: SITE, cookie },
      body: JSON.stringify({ accept, oauth_query: new URL(location, SITE).search.slice(1) }),
    }),
  );
  expect(response.status).toBe(200);
  return new URL(((await response.json()) as { url: string }).url);
}

async function postToken(body: Record<string, string>) {
  const response = await authRoute.POST(
    new Request(`${ISSUER}/oauth2/token`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(body),
    }),
  );
  return { status: response.status, body: (await response.json()) as Record<string, string> };
}

const codeRequest = (app: App, code: string, verifier: string) => ({
  grant_type: "authorization_code",
  client_id: app.client_id,
  redirect_uri: app.redirect_uris[0],
  code,
  code_verifier: verifier,
  resource: MCP,
});
const refreshRequest = (app: App, token: string) => ({
  grant_type: "refresh_token",
  client_id: app.client_id,
  refresh_token: token,
  resource: MCP,
});

/** Authorize + Allow, up to the one-time code. */
async function getCode(app: App, cookie: string, change?: Record<string, string>) {
  const { location, verifier } = await authorize(app, cookie, change);
  const back = await answerRequest(location!, cookie, true);
  return { back, code: back.searchParams.get("code")!, verifier };
}

/** The whole flow. */
async function connect(app: App, cookie: string, change?: Record<string, string>) {
  const { code, verifier } = await getCode(app, cookie, change);
  const { status, body } = await postToken(codeRequest(app, code, verifier));
  expect(status, JSON.stringify(body)).toBe(200);
  return body;
}

/**
 * As if the user's apps (or one of them) did nothing for this many days: the "Allow" and the tokens are that much older.
 * The access tokens are signed, so they can't be made older.
 */
async function daysPass(days: number, email = EMAIL, app?: App) {
  const [{ id }] = await getDb().select({ id: users.id }).from(users).where(eq(users.email, email));
  const earlier = (date: Date | null) => date && new Date(date.getTime() - days * 86_400_000);
  for (const table of [oauthConsents, oauthRefreshTokens]) {
    const ofApp = and(eq(table.userId, id), app && eq(table.clientId, app.client_id));
    for (const row of await getDb().select().from(table).where(ofApp)) {
      await getDb()
        .update(table)
        .set({
          createdAt: earlier(row.createdAt),
          ...("updatedAt" in row && { updatedAt: earlier(row.updatedAt) }),
          ...("expiresAt" in row && { expiresAt: earlier(row.expiresAt) }),
        })
        .where(eq(table.id, row.id));
    }
  }
}

/** Where the app's request sends the user: "asked" = the Allow page, "code" = straight back to the app. */
async function whenAsked(app: App, cookie: string, change?: Record<string, string>) {
  const { location } = await authorize(app, cookie, change);
  const url = new URL(location!, SITE);
  if (url.pathname === "/connect-ai/allow") return "asked";
  return url.searchParams.has("code") ? "code" : `${url}`;
}

/** Calls a tool that needs the account, as the AI app does with its token. */
async function listMyArtists(accessToken: string) {
  const response = await mcpRoute.POST(
    new Request(MCP, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "list_my_artists", arguments: {} } }),
    }),
  );
  await response.text();
  return response.status;
}

beforeEach(async () => {
  await resetDatabase();
  sent.length = 0;
});

describe("the .well-known addresses", () => {
  it("wait for a real request: `next build`, without secrets or database, must not run our login code", async () => {
    vi.mocked(connection).mockRejectedValueOnce(new Error("building"));
    const { GET } = await import("@/lib/login/oauth-metadata");
    await expect(GET(new Request("http://localhost:3000/.well-known/oauth-protected-resource"))).rejects.toThrow("building");
  });

  it("describe our OAuth server, with what Claude and ChatGPT need", async () => {
    const response = await authorizationServer.GET(
      new Request(`${SITE}/.well-known/oauth-authorization-server/api/auth`),
    );
    expect(response.status).toBe(200);
    const metadata = await response.json();
    expect(metadata).toMatchObject({
      issuer: ISSUER,
      authorization_endpoint: `${ISSUER}/oauth2/authorize`,
      token_endpoint: `${ISSUER}/oauth2/token`,
      jwks_uri: `${ISSUER}/jwks`,
      code_challenge_methods_supported: ["S256"],
      client_id_metadata_document_supported: true,
      authorization_response_iss_parameter_supported: true,
      scopes_supported: ["marks", "offline_access"],
      grant_types_supported: ["authorization_code", "refresh_token"],
    });
    expect(metadata.token_endpoint_auth_methods_supported).toEqual(expect.arrayContaining(["none", "private_key_jwt"]));
    expect(metadata).not.toHaveProperty("registration_endpoint");
  });

  it.each([
    ["/.well-known/oauth-protected-resource/api/mcp", protectedResource],
    ["/.well-known/oauth-protected-resource", protectedResourceRoot],
  ])("%s says who gives the tokens for /api/mcp", async (path, route) => {
    const response = await route.GET(new Request(SITE + path));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      resource: MCP,
      authorization_servers: [ISSUER],
      scopes_supported: ["marks"],
    });
  });
});

describe("connecting an AI app", () => {
  it("asks to log in first, then to allow, with the whole request in the address", async () => {
    const loggedOut = await authorize(CLAUDE, undefined);
    const loginPage = new URL(loggedOut.location!, SITE);
    expect(loginPage.pathname).toBe("/login");
    expect(loginPage.searchParams.get("client_id")).toBe(CLAUDE.client_id);
    expect(loginPage.searchParams.get("sig")).toBeTruthy();

    const loggedIn = await authorize(CLAUDE, await login());
    expect(new URL(loggedIn.location!, SITE).pathname).toBe("/connect-ai/allow");
    const [client] = await getDb().select().from(oauthClients);
    expect(client).toMatchObject({ name: "Claude", uri: "https://claude.ai", userId: null });
  });

  it("Allow → code → tokens for /api/mcp, for this user, without the e-mail address", async () => {
    const cookie = await login();
    const [user] = await getDb().select().from(users);
    const { back, code, verifier } = await getCode(CLAUDE, cookie);
    expect(back.origin + back.pathname).toBe(CLAUDE.redirect_uris[0]);
    expect(back.searchParams.get("state")).toBe("state-1");
    expect(back.searchParams.get("iss")).toBe(ISSUER);

    const { body } = await postToken(codeRequest(CLAUDE, code, verifier));
    expect(body.scope).toBe("marks offline_access");
    const claims = decodeJwt(body.access_token);
    expect(claims).toMatchObject({ sub: user.id, aud: MCP, iss: ISSUER, azp: CLAUDE.client_id });
    expect(JSON.stringify([claims, body])).not.toContain(EMAIL);
    expect(body).not.toHaveProperty("id_token");

    // the same code a second time: refused
    expect((await postToken(codeRequest(CLAUDE, code, verifier))).body.error).toBe("invalid_grant");
  });

  it("Cancel → back to the app with an error, nothing allowed", async () => {
    const cookie = await login();
    const { location } = await authorize(CLAUDE, cookie);
    const back = await answerRequest(location!, cookie, false);
    expect(back.origin + back.pathname).toBe(CLAUDE.redirect_uris[0]);
    expect(back.searchParams.get("error")).toBe("access_denied");
    expect(back.searchParams.get("iss")).toBe(ISSUER);
    expect(await getDb().select().from(oauthConsents)).toHaveLength(0);
  });

  it("works for Claude Code, which listens on any port of the user's computer", async () => {
    const cookie = await login();
    for (const host of ["localhost", "127.0.0.1"]) {
      const redirect = `http://${host}:3118/callback`;
      const { location, verifier } = await authorize(CLAUDE_CODE, cookie, { redirect_uri: redirect, prompt: "consent" });
      const back = await answerRequest(location!, cookie, true);
      expect(back.origin + back.pathname).toBe(redirect);
      const request = codeRequest(CLAUDE_CODE, back.searchParams.get("code")!, verifier);
      expect((await postToken({ ...request, redirect_uri: redirect })).status).toBe(200);
    }
  });

  it("accepts ChatGPT's metadata document", async () => {
    const { location } = await authorize(CHATGPT, await login());
    expect(new URL(location!, SITE).pathname).toBe("/connect-ai/allow");
  });

  it("refuses an address the app didn't declare: the user isn't sent there", async () => {
    const { location } = await authorize(CLAUDE, await login(), { redirect_uri: "https://evil.example/callback" });
    expect(location ?? "").not.toMatch(/^https:\/\/evil\.example/);
    expect(location ?? "").not.toContain("/connect-ai/allow");
  });

  it("refuses an unknown app, and an app without PKCE", async () => {
    const cookie = await login();
    const unknown = await authorize({ ...CLAUDE, client_id: "https://unknown.example.com/client.json" }, cookie);
    expect(unknown.location ?? "").not.toContain("/connect-ai/allow");
    const plain = await authorize(CLAUDE, cookie, { code_challenge: "", code_challenge_method: "" });
    expect(plain.location ?? "").not.toContain("/connect-ai/allow");
  });

  it("refuses a wrong code verifier", async () => {
    const { code } = await getCode(CLAUDE, await login());
    const { status, body } = await postToken(codeRequest(CLAUDE, code, randomBytes(32).toString("base64url")));
    expect(status).toBeGreaterThanOrEqual(400);
    expect(body).not.toHaveProperty("access_token");
  });

  it("refuses the scopes that give the e-mail address", async () => {
    const { location } = await authorize(CLAUDE, await login(), { scope: "marks openid email" });
    expect(new URL(location!, SITE).searchParams.get("error")).toBe("invalid_scope");
  });
});

describe("the login and Allow pages", () => {
  /** What Next.js gives a page as searchParams. */
  const searchParams = (location: string) => {
    const params = new URL(location, SITE).searchParams;
    return Object.fromEntries(
      [...new Set(params.keys())].map((key) => [key, params.getAll(key).length > 1 ? params.getAll(key) : params.get(key)!]),
    );
  };

  it("know which app asks, before and after the login", async () => {
    const expected = {
      app: "Claude",
      site: "claude.ai",
      returnTo: { address: "claude.ai", onThisComputer: false },
    };
    const loggedOut = await authorize(CLAUDE, undefined);
    expect(await readConnectRequest(searchParams(loggedOut.location!))).toMatchObject(expected);
    const loggedIn = await authorize(CLAUDE, await login());
    expect(await readConnectRequest(searchParams(loggedIn.location!))).toMatchObject(expected);
  });

  it("the request survives the login mail, also when the mail is opened after the signature expired", async () => {
    const { location, verifier } = await authorize(CLAUDE, undefined, { prompt: "login consent", state: "a+b&c=d" });
    const request = await readConnectRequest(searchParams(location!));
    if (!request || request === "expired") throw new Error("no request");

    // the form → the mail → the verify page's address, in a browser without a cookie
    const headers = new Headers();
    const metadata = { locale: "fr", redirect: request.again };
    await getAuth().api.signInMagicLink({ body: { email: EMAIL, metadata }, headers });
    const link = new URL(/http\S+/.exec(sent.at(-1)!.text)![0]);
    expect(link.pathname).toBe("/fr/login/verify");
    const goTo = link.searchParams.get("redirect")!;
    expect(goTo).toBe(request.again);

    const cookie = await login();
    vi.useFakeTimers({ now: Date.now() + 14 * 60_000, toFake: ["Date"] });
    try {
      const again = await authRoute.GET(new Request(SITE + goTo, { headers: { accept: "text/html", cookie } }));
      const allowPage = again.headers.get("location")!;
      expect(new URL(allowPage, SITE).pathname).toBe("/connect-ai/allow");
      const fresh = await readConnectRequest(searchParams(allowPage));
      if (!fresh || fresh === "expired") throw new Error("no request");
      // "Allow" sends back what the page received
      const back = await answerRequest(`/?${fresh.query}`, cookie, true);
      expect(back.searchParams.get("state")).toBe("a+b&c=d");
      const tokens = await postToken(codeRequest(CLAUDE, back.searchParams.get("code")!, verifier));
      expect(tokens.status).toBe(200);
    } finally {
      vi.useRealTimers();
    }
  });

  it("refuse a changed, unsigned, incomplete or old request", async () => {
    const cookie = await login();
    const { location } = await authorize(CLAUDE, cookie);
    const good = searchParams(location!);
    expect(await readConnectRequest(good)).toMatchObject({ app: "Claude" });

    for (const bad of [
      { ...good, redirect_uri: "https://evil.example/callback" },
      { ...good, client_id: CHATGPT.client_id },
      { ...good, scope: "marks" },
      { ...good, extra: "1" },
      { ...good, exp: String(Number(good.exp) + 3600) },
      { ...good, sig: "x" },
      { ...good, sig: [good.sig as string, "x"] },
      { ...good, state: undefined },
      { sig: good.sig },
    ]) {
      expect(await readConnectRequest(bad)).toBe("expired");
    }
    expect(await readConnectRequest({ ...good, sig: undefined })).toBeNull();
    expect(await readConnectRequest({})).toBeNull();

    vi.useFakeTimers({ now: Date.now() + 11 * 60_000, toFake: ["Date"] });
    try {
      expect(await readConnectRequest(good)).toBe("expired");
    } finally {
      vi.useRealTimers();
    }
  });

  it("a changed request is refused at the click too: nothing allowed", async () => {
    const cookie = await login();
    const { location } = await authorize(CLAUDE, cookie);
    const changed = new URL(location!, SITE).searchParams;
    changed.set("redirect_uri", "https://evil.example/callback");
    for (const [query, cookies, status] of [
      [changed.toString(), cookie, 400],
      [new URL(location!, SITE).search.slice(1), "", 401], // logged out since
    ] as const) {
      const response = await authRoute.POST(
        new Request(`${ISSUER}/oauth2/consent`, {
          method: "POST",
          headers: { "content-type": "application/json", origin: SITE, cookie: cookies },
          body: JSON.stringify({ accept: true, oauth_query: query }),
        }),
      );
      expect(response.status).toBe(status);
    }
    expect(await getDb().select().from(oauthConsents)).toHaveLength(0);
  });
});

describe("staying connected", () => {
  it("a refresh gives new tokens, valid 30 days again; only hashes are stored", async () => {
    const first = await connect(CLAUDE, await login());
    // as if the first token was 29 days old
    await getDb().update(oauthRefreshTokens).set({ expiresAt: new Date(Date.now() + 86_400_000) });

    const { status, body: second } = await postToken(refreshRequest(CLAUDE, first.refresh_token));
    expect(status).toBe(200);
    expect(second.refresh_token).not.toBe(first.refresh_token);
    expect(decodeJwt(second.access_token).aud).toBe(MCP);

    const rows = await getDb().select().from(oauthRefreshTokens);
    const active = rows.filter((row) => !row.revoked);
    expect(active).toHaveLength(1);
    const days = (active[0].expiresAt!.getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29.9);
    const stored = JSON.stringify(rows);
    for (const token of [first.refresh_token, second.refresh_token, first.access_token, second.access_token]) {
      expect(stored).not.toContain(token);
    }
  });

  it("not used for 30 days → has to connect again", async () => {
    const tokens = await connect(CLAUDE, await login());
    await getDb().update(oauthRefreshTokens).set({ expiresAt: new Date(Date.now() - 1000) });
    expect((await postToken(refreshRequest(CLAUDE, tokens.refresh_token))).body.error).toBe("invalid_grant");
  });

  it("not used for 30 days → the Allow page again, once; its new Allow has today's date", async () => {
    const cookie = await login();
    const old = await connect(CLAUDE, cookie);
    await daysPass(31);
    expect(await listMyArtists(old.access_token)).toBe(401);
    expect(await whenAsked(CLAUDE, cookie, { prompt: "none" })).toContain("error=consent_required");
    expect(await whenAsked(CLAUDE, cookie)).toBe("asked");
    expect(await whenAsked(CLAUDE, cookie)).toBe("asked"); // closed the page without an answer: asked again

    const { code, verifier } = await getCode(CLAUDE, cookie); // Allow gives a code at once
    expect(code).toBeTruthy();
    expect(await whenAsked(CLAUDE, cookie)).toBe("code"); // allowed, no token yet
    const { body } = await postToken(codeRequest(CLAUDE, code, verifier));
    expect(await listMyArtists(body.access_token)).toBe(200);
    expect(await whenAsked(CLAUDE, cookie)).toBe("code");
    const [consent] = await getDb().select().from(oauthConsents);
    expect(Date.now() - consent.createdAt!.getTime()).toBeLessThan(60_000);
  });

  it("Cancel after 30 days: nothing allowed, not listed", async () => {
    const cookie = await login();
    await connect(CLAUDE, cookie);
    await daysPass(31);
    const { location } = await authorize(CLAUDE, cookie);
    const back = await answerRequest(location!, cookie, false);
    expect(back.searchParams.get("error")).toBe("access_denied");
    expect(await getDb().select().from(oauthConsents)).toHaveLength(0);
  });

  it("an app in use keeps its Allow, however old that is", async () => {
    const cookie = await login();
    let tokens = await connect(CLAUDE, cookie);
    for (let i = 0; i < 3; i++) {
      await daysPass(20);
      const refreshed = await postToken(refreshRequest(CLAUDE, tokens.refresh_token));
      expect(refreshed.status).toBe(200);
      tokens = refreshed.body;
    }
    await daysPass(29);
    expect(await whenAsked(CLAUDE, cookie)).toBe("code");
    expect(await listMyArtists(tokens.access_token)).toBe(200);
  });

  it("an app without a refresh token: connecting is its use, the same 30 days", async () => {
    const cookie = await login();
    const marksOnly = { scope: "marks" };
    expect(await connect(CLAUDE, cookie, marksOnly)).not.toHaveProperty("refresh_token");
    for (let i = 0; i < 3; i++) {
      await daysPass(20);
      expect(await whenAsked(CLAUDE, cookie, marksOnly)).toBe("code");
    }
    await daysPass(31);
    expect(await whenAsked(CLAUDE, cookie, marksOnly)).toBe("asked");
  });

  it("connected again without a refresh token: the old, expired ones don't make it ask in a loop", async () => {
    const cookie = await login();
    await connect(CLAUDE, cookie);
    await daysPass(31);
    const tokens = await connect(CLAUDE, cookie, { scope: "marks" });
    expect(await listMyArtists(tokens.access_token)).toBe(200);
    expect(await whenAsked(CLAUDE, cookie, { scope: "marks" })).toBe("code");
  });

  it("one app unused for 30 days: the user's other app and the other user keep their Allow", async () => {
    const [cookie, otherCookie] = [await login(), await login("other@example.be")];
    const claude = await connect(CLAUDE, cookie);
    const claudeCode = await connect(CLAUDE_CODE, cookie);
    const other = await connect(CLAUDE, otherCookie);
    await daysPass(31, EMAIL, CLAUDE);
    expect(await listMyArtists(claude.access_token)).toBe(401);
    expect((await getConnectedApps(decodeJwt(claude.access_token).sub)).map((app) => app.name)).toEqual(["Claude Code"]);
    expect(await whenAsked(CLAUDE, cookie)).toBe("asked");

    expect(await whenAsked(CLAUDE_CODE, cookie)).toBe("code");
    expect(await whenAsked(CLAUDE, otherCookie)).toBe("code");
    expect(await listMyArtists(claudeCode.access_token)).toBe(200);
    expect(await listMyArtists(other.access_token)).toBe(200);
    expect((await postToken(refreshRequest(CLAUDE, other.refresh_token))).status).toBe(200);
  });

  it("logging out of the website leaves the connection alone", async () => {
    const cookie = await login();
    const tokens = await connect(CLAUDE, cookie);
    const response = await authRoute.POST(
      new Request(`${ISSUER}/sign-out`, { method: "POST", headers: { origin: SITE, cookie } }),
    );
    expect(response.status).toBe(200);
    expect(await getDb().select().from(authSessions)).toHaveLength(0);

    expect((await postToken(refreshRequest(CLAUDE, tokens.refresh_token))).status).toBe(200);
    expect(await getDb().select().from(oauthConsents)).toHaveLength(1);
  });

  it("the MCP accepts the token, also after a website logout and a refresh, until the user disconnects", async () => {
    const tokens = await connect(CLAUDE, await login());
    expect(await listMyArtists(tokens.access_token)).toBe(200);
    await getDb().delete(authSessions);
    expect(await listMyArtists(tokens.access_token)).toBe(200);
    const { body: refreshed } = await postToken(refreshRequest(CLAUDE, tokens.refresh_token));
    expect(await listMyArtists(refreshed.access_token)).toBe(200);
    await getDb().delete(oauthConsents);
    expect(await listMyArtists(refreshed.access_token)).toBe(401);
  });

  it("user deleted → the connections are gone, another user's stay", async () => {
    const tokens = await connect(CLAUDE, await login());
    const other = await connect(CLAUDE, await login("other@example.be"));
    await getDb().delete(users).where(eq(users.email, EMAIL));

    expect(await getDb().select().from(oauthConsents)).toHaveLength(1);
    expect(await getDb().select().from(oauthRefreshTokens)).toHaveLength(1);
    expect((await postToken(refreshRequest(CLAUDE, tokens.refresh_token))).body.error).toBe("invalid_grant");
    expect((await postToken(refreshRequest(CLAUDE, other.refresh_token))).status).toBe(200);
  });
});

describe("the connected AI apps on the profile", () => {
  const userId = async (email = EMAIL) =>
    (await getDb().select({ id: users.id }).from(users).where(eq(users.email, email)))[0].id;
  const names = async (user: string) => (await getConnectedApps(user)).map((app) => app.name);

  it("none, then each app with its name and when it was allowed, the oldest first", async () => {
    const cookie = await login();
    const user = await userId();
    expect(await getConnectedApps(user)).toEqual([]);

    await connect(CLAUDE, cookie);
    const allowed = new Date("2026-12-14T10:00:00Z");
    await getDb().update(oauthConsents).set({ createdAt: allowed });
    await connect(CLAUDE_CODE, cookie);
    const apps = await getConnectedApps(user);
    expect(apps[0]).toEqual({ id: CLAUDE.client_id, name: "Claude", site: "claude.ai", connectedAt: allowed });
    expect(apps[1]).toMatchObject({ id: CLAUDE_CODE.client_id, name: "Claude Code" });
    expect(apps).toHaveLength(2);
  });

  it("the same app allowed twice: one line, and one disconnect ends both connections", async () => {
    const cookie = await login();
    const user = await userId();
    const tokens = [await connect(CLAUDE, cookie), await connect(CLAUDE, cookie, { prompt: "consent" })];
    // two "Allow" at the same moment: Better Auth has no rule against a second row
    const [consent] = await getDb().select().from(oauthConsents);
    await getDb().insert(oauthConsents).values({ ...consent, id: "second" });
    expect(await names(user)).toEqual(["Claude"]);

    await disconnectApp(user, CLAUDE.client_id);
    expect(await names(user)).toEqual([]);
    for (const { access_token, refresh_token } of tokens) {
      expect(await listMyArtists(access_token)).toBe(401);
      expect((await postToken(refreshRequest(CLAUDE, refresh_token))).body.error).toBe("invalid_grant");
    }
  });

  it("disconnects one app of one user: the other app and the other user stay connected", async () => {
    const cookie = await login();
    const [user, claude, claudeCode] = [await userId(), await connect(CLAUDE, cookie), await connect(CLAUDE_CODE, cookie)];
    const otherClaude = await connect(CLAUDE, await login("other@example.be"));
    const other = await userId("other@example.be");

    await disconnectApp(user, CLAUDE.client_id);
    expect(await names(user)).toEqual(["Claude Code"]);
    expect(await names(other)).toEqual(["Claude"]);
    expect(await listMyArtists(claude.access_token)).toBe(401);
    expect(await listMyArtists(claudeCode.access_token)).toBe(200);
    expect(await listMyArtists(otherClaude.access_token)).toBe(200);
    expect((await postToken(refreshRequest(CLAUDE, otherClaude.refresh_token))).status).toBe(200);

    await disconnectApp(user, CLAUDE.client_id); // again, from another tab: nothing happens
    expect(await names(user)).toEqual(["Claude Code"]);
  });

  it("removes every stored token, also one asked without naming /api/mcp", async () => {
    const cookie = await login();
    const { location, verifier } = await authorize(CLAUDE, cookie, { resource: "", scope: "marks" });
    const back = await answerRequest(location!, cookie, true);
    const request: Record<string, string> = codeRequest(CLAUDE, back.searchParams.get("code")!, verifier);
    delete request.resource;
    expect((await postToken(request)).status).toBe(200);
    expect(await getDb().select().from(oauthAccessTokens)).toHaveLength(1);
    expect(await names(await userId())).toEqual(["Claude"]); // without a refresh token too

    await disconnectApp(await userId(), CLAUDE.client_id);
    for (const table of [oauthConsents, oauthRefreshTokens, oauthAccessTokens]) {
      expect(await getDb().select().from(table)).toHaveLength(0);
    }
  });

  it("an app not used for 30 days is no longer listed", async () => {
    const cookie = await login();
    const tokens = await connect(CLAUDE, cookie);
    await daysPass(20);
    await postToken(refreshRequest(CLAUDE, tokens.refresh_token)); // used: the first token ends, the second doesn't
    await daysPass(20);
    expect(await names(await userId())).toEqual(["Claude"]);
    await daysPass(11);
    expect(await names(await userId())).toEqual([]);
    await connect(CLAUDE, cookie);
    expect(await names(await userId())).toEqual(["Claude"]);
  });
});

describe("what is closed", () => {
  it("nobody can register an app, logged in or not", async () => {
    const cookie = await login();
    for (const [path, headers] of [
      ["/oauth2/register", {}],
      ["/oauth2/register", { cookie, origin: SITE }],
      ["/oauth2/create-client", { cookie, origin: SITE }],
    ] as const) {
      const response = await authRoute.POST(
        new Request(ISSUER + path, {
          method: "POST",
          headers: { "content-type": "application/json", ...headers },
          body: JSON.stringify({ client_name: "Mine", redirect_uris: ["https://mine.example.com/callback"] }),
        }),
      );
      expect(response.status, path).toBeGreaterThanOrEqual(400);
    }
    expect(await getDb().select().from(oauthClients)).toHaveLength(0);
  });

  it("no signed copy of the user, e-mail address included", async () => {
    const cookie = await login();
    expect((await authRoute.GET(new Request(`${ISSUER}/token`, { headers: { cookie } }))).status).toBe(404);
    const session = await authRoute.GET(new Request(`${ISSUER}/get-session`, { headers: { cookie } }));
    expect(session.headers.get("set-auth-jwt")).toBeNull();
  });

  it("an access token says nothing at /userinfo and doesn't log in on the website", async () => {
    const { access_token } = await connect(CLAUDE, await login());
    const headers = { authorization: `Bearer ${access_token}` };
    const userinfo = await authRoute.GET(new Request(`${ISSUER}/oauth2/userinfo`, { headers }));
    expect(userinfo.status).toBeGreaterThanOrEqual(400);
    expect(await userinfo.text()).not.toContain(EMAIL);
    expect(await getAuth().api.getSession({ headers: new Headers(headers) })).toBeNull();
  });

  it("a token asked without naming /api/mcp isn't valid for it, and only its hash is stored", async () => {
    const cookie = await login();
    const { location, verifier } = await authorize(CLAUDE, cookie, { resource: "" });
    const back = await answerRequest(location!, cookie, true);
    const request: Record<string, string> = codeRequest(CLAUDE, back.searchParams.get("code")!, verifier);
    delete request.resource;
    const { status, body } = await postToken(request);
    expect(status, JSON.stringify(body)).toBe(200);
    expect(body.access_token).not.toContain("."); // not a signed token: it names no address
    const [row] = await getDb().select().from(oauthAccessTokens);
    expect(row.token).not.toContain(body.access_token);
    expect(row.resources ?? []).toEqual([]);
    expect(await listMyArtists(body.access_token)).toBe(401);
  });
});
