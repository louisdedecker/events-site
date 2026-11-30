// Better Auth configuration (task 013), server side only. Login = magic link: the user types an e-mail, gets a
// link, clicks it → logged in for 30 days. The first login creates the user (no separate sign-up).
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { magicLink } from "better-auth/plugins";
import { getDb } from "@/db";
import { authAccounts, authSessions, authVerifications, users } from "@/db/schema";
import { routing, type Locale } from "@/i18n/routing";
import { DEV_LAN_HOSTS, DEV_PORT } from "@/lib/dev-hosts";
import { env } from "@/lib/env";
import { sendLoginMail, verifyPageUrl } from "@/lib/login/mail";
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
      schema: { user: users, session: authSessions, account: authAccounts, verification: authVerifications },
    }),
    session: {
      expiresIn: SESSION_LENGTH,
      updateAge: 60 * 60 * 24, // used at least once a day → the 30 days start again (stay logged in while active)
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
