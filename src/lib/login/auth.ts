// Better Auth configuration (task 013), server side only. Login = magic link: the user types an e-mail, gets a
// link, clicks it → logged in for 30 days. The first login creates the user (no separate sign-up).
//
// Also our OAuth server (feature 005): an AI app (Claude, ChatGPT…) asks to use /api/mcp for a user. The user logs in and
// clicks "Allow", the app gets a code, then an access token (1 hour) and a refresh token. Its addresses: /api/auth/oauth2/…
import { cimd } from "@better-auth/cimd";
import { fetchClientMetadataResource } from "@better-auth/cimd/node";
import { mcp } from "@better-auth/mcp";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { jwt, magicLink } from "better-auth/plugins";
import { getDb } from "@/db";
import {
  authAccounts,
  authSessions,
  authSigningKeys,
  authVerifications,
  oauthAccessTokens,
  oauthClientAssertions,
  oauthClientResources,
  oauthClients,
  oauthConsents,
  oauthRefreshTokens,
  oauthResources,
  users,
} from "@/db/schema";
import { routing, type Locale } from "@/i18n/routing";
import { DEV_LAN_HOSTS, DEV_PORT } from "@/lib/dev-hosts";
import { env } from "@/lib/env";
import { refreshPermission } from "@/lib/login/app-permission";
import { sendLoginMail, verifyPageUrl } from "@/lib/login/mail";
import { AI_APP_SCOPES, mcpAddress, UNUSED_APP_DAYS } from "@/lib/login/oauth";
import { safeRedirect } from "@/lib/login/redirect";

const LINK_VALIDITY = 15 * 60; // seconds
const SESSION_LENGTH = 60 * 60 * 24 * 30; // 30 days, in seconds

function createAuth() {
  return betterAuth({
    secret: env.betterAuthSecret,
    baseURL: env.betterAuthUrl,
    basePath: "/api/auth", // every Better Auth URL: /api/auth/… (src/app/api/auth/[...all]/route.ts)
    // Better Auth refuses a POST whose Origin isn't baseURL ("Invalid origin", 403: CSRF protection). In dev, also
    // accept the Mac's LAN address (site opened at http://10.0.0.31:3000). Prod: only baseURL.
    trustedOrigins:
      env.appEnv === "development" ? DEV_LAN_HOSTS.map((host) => `http://${host}:${DEV_PORT}`) : [],
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      // Better Auth's names → our tables (see src/db/schema.ts for why they're renamed)
      schema: {
        user: users,
        session: authSessions,
        account: authAccounts,
        verification: authVerifications,
        jwks: authSigningKeys,
        oauthClient: oauthClients,
        oauthResource: oauthResources,
        oauthClientResource: oauthClientResources,
        oauthConsent: oauthConsents,
        oauthRefreshToken: oauthRefreshTokens,
        oauthAccessToken: oauthAccessTokens,
        oauthClientAssertion: oauthClientAssertions,
      },
    }),
    session: {
      expiresIn: SESSION_LENGTH,
      updateAge: 60 * 60 * 24, // used at least once a day → the 30 days start again (stay logged in while active)
    },
    // The jwt plugin's own address: it would sign the whole user, e-mail address included. Nothing here needs it.
    disabledPaths: ["/token"],
    hooks: {
      // An AI app sends the user here to connect. Better Auth skips the Allow page when the user allowed the app before,
      // however long ago: an "Allow" of an app unused for 30 days is taken away first (M4).
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/oauth2/authorize") return;
        const appId: unknown = ctx.query?.client_id ?? ctx.body?.client_id; // the request can also be a POST
        const session = await getSessionFromCtx(ctx);
        if (session && typeof appId === "string") await refreshPermission(session.user.id, appId);
      }),
    },
    plugins: [
      magicLink({
        expiresIn: LINK_VALIDITY,
        storeToken: "hashed", // the database only holds a hash of the token: reading it doesn't let you log in
        rateLimit: { window: 60, max: 5 }, // per IP: 5 login mails / verifications a minute (prod only)
        // Better Auth builds its own link to /api/auth/magic-link/verify, which logs in on a simple GET: a mail
        // scanner opening it would use it up. We send a link to our own page instead (the "Log in" button).
        sendMagicLink: async ({ email, token, metadata }) => {
          const locale = (metadata?.locale as Locale) ?? routing.defaultLocale;
          const redirect = safeRedirect(metadata?.redirect as string, `/${locale}/events`);
          await sendLoginMail(email, locale, verifyPageUrl(env.betterAuthUrl, locale, token, redirect));
        },
      }),
      // signs the access tokens. No signed copy of the user in the answer of get-session (same reason as "/token")
      jwt({ disableSettingJwtHeader: true }),
      mcp({
        resource: mcpAddress(env.betterAuthUrl), // a token only works for this address
        loginPage: "/login", // without a language: the proxy adds the visitor's (src/proxy.ts)
        consentPage: "/connect-ai/allow",
        scopes: [...AI_APP_SCOPES], // no "openid", "profile" or "email": an AI app never gets the e-mail address
        grantTypes: ["authorization_code", "refresh_token"], // always for a user, never for the app itself
        storeTokens: "hashed",
        refreshTokenExpiresIn: UNUSED_APP_DAYS * 24 * 60 * 60, // seconds. Each use gives a new one: 30 days from the last use
        // Nobody adds apps or changes them by hand: without these two, every logged-in user could
        clientPrivileges: () => false,
        resourcePrivileges: () => false,
        // the login page names the app before the user is logged in; only for a request we signed (connect-request.ts)
        allowPublicClientPrelogin: true,
        // per IP (prod only): every user of claude.ai comes from the same few addresses, 20 a minute is too few
        rateLimit: { token: { window: 60, max: 300 } },
      }),
      // An AI app's id is the https address of a public document that describes it (name, where to send the user back):
      // we read it there, so there is no open registration. The transport refuses private addresses and redirects.
      cimd({ fetchClientMetadataResource, metadataProfile: "mcp-2026-07-28" }),
      // last: when a Server Action calls getAuth().api.… (the verify page), copies the Set-Cookie into Next's cookies
      nextCookies(),
    ],
  });
}

let instance: ReturnType<typeof createAuth> | undefined;

/** Created on the first call, not at import, so `next build` needs no secret or database (like getDb). */
export function getAuth() {
  instance ??= createAuth();
  return instance;
}
