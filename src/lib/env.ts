/**
 * The only place that reads process.env.
 * Values that are required use getters: they throw only when the code actually needs them,
 * so e.g. `npm run build` doesn't fail just because EVENTS_FETCH_TOKEN isn't set on the build machine.
 */
function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

export const env = {
  /** Where the app runs: "development" (Mac), "production" (Coolify)… Ours, unlike NODE_ENV (see task 003 part D). */
  get appEnv(): string {
    return process.env.APP_ENV ?? "development";
  },
  get eventsDataDir(): string {
    return process.env.EVENTS_DATA_DIR ?? "/data/shared";
  },
  /** Bearer token of POST /api/events/fetch (n8n). */
  get eventsFetchToken(): string {
    return required("EVENTS_FETCH_TOKEN");
  },
  /** Bearer token of GET /api/events (future mobile app, curl). A different token: reading must not allow importing. */
  get eventsApiToken(): string {
    return required("EVENTS_API_TOKEN");
  },
  get databaseUrl(): string {
    return required("DATABASE_URL");
  },

  // ── login (task 013) ──
  /** Signs the session cookies. Generate with: openssl rand -hex 32 */
  get betterAuthSecret(): string {
    return required("BETTER_AUTH_SECRET");
  },
  /** The site's public address, used in the login mail link: http://localhost:3000 / https://bel-events.supertoaster.be */
  get betterAuthUrl(): string {
    return required("BETTER_AUTH_URL");
  },
  /** Mail server. Dev: Mailpit (localhost:1025, no user/password). Prod: smtp.resend.com:465, user "resend". */
  get smtp() {
    const port = Number(process.env.SMTP_PORT ?? 1025);
    return {
      host: required("SMTP_HOST"),
      port,
      user: process.env.SMTP_USER || undefined,
      password: process.env.SMTP_PASSWORD || undefined,
    };
  },
  /** Sender of the login mails, e.g. "bel-events <login@email.supertoaster.be>" */
  get mailFrom(): string {
    return required("MAIL_FROM");
  },
  /** Dev only: e-mail pre-filled in the /login form. Always undefined outside APP_ENV=development. */
  get devLoginEmail(): string | undefined {
    if (this.appEnv !== "development") return undefined;
    return process.env.DEV_LOGIN_EMAIL || undefined;
  },

  // ── admin (feature 003) ──
  /** Opens the admin part (/<lang>/admin). Not set or empty = no admin part (404, M11). Generate with: openssl rand -base64 24 */
  get adminPassword(): string | undefined {
    return process.env.ADMIN_PASSWORD || undefined;
  },

  /** Visitor statistics (task 034). Undefined = no tracker (dev). */
  get umami(): { scriptUrl: string; websiteId: string } | undefined {
    const scriptUrl = process.env.UMAMI_SCRIPT_URL;
    const websiteId = process.env.UMAMI_WEBSITE_ID;
    return scriptUrl && websiteId ? { scriptUrl, websiteId } : undefined;
  },
};
