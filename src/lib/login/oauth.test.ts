// Integration test (feature 005): our OAuth server against the test database, without a browser. The requests go through
// the same route handlers as in the app. Only the download of an AI app's metadata document is replaced: the documents
// below are copies of the real ones (2026-12-20).
import { createHash, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/db";
import { authSessions, oauthAccessTokens, oauthClients, oauthConsents, oauthRefreshTokens, users } from "@/db/schema";
import type { Mail } from "@/lib/mail";
import { resetDatabase } from "../../../test/db";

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
const authRoute = await import("@/app/api/auth/[...all]/route");
const authorizationServer = await import("@/app/.well-known/oauth-authorization-server/api/auth/route");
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
async function getCode(app: App, cookie: string) {
  const { location, verifier } = await authorize(app, cookie);
  const back = await answerRequest(location!, cookie, true);
  return { back, code: back.searchParams.get("code")!, verifier };
}

/** The whole flow. */
async function connect(app: App, cookie: string) {
  const { code, verifier } = await getCode(app, cookie);
  const { status, body } = await postToken(codeRequest(app, code, verifier));
  expect(status, JSON.stringify(body)).toBe(200);
  return body;
}

beforeEach(async () => {
  await resetDatabase();
  sent.length = 0;
});

describe("the .well-known addresses", () => {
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
  });
});
