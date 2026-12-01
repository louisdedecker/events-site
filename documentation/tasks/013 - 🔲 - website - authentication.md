# 013 - 🔲 - website - authentication

Status: **built and tested on the Mac** ✅ (2026-11-30). Left: step 9, sending real mails in prod (Resend account,
DNS records, Coolify variables) 🔲.

## Why
`documentation/specs/website-specs.md` says logged-in users get extra buttons on every event: **like**, **dislike** (hides the event, with a
filter to see them again) and **interested**. To store those per person we need to know who the visitor is:
a `users` table and a way to log in. The MCP server (task 024) will need the same users later.

This task only covers **logging in and out**. The like / dislike / interested buttons and their table are the next task.

## How to log in locally (dev)
In dev **no real mail is sent**: every mail goes to **Mailpit**, a fake mail server in the local Docker, which shows
it in a web inbox. Nothing arrives in your Gmail, whatever address you type.

1. `docker compose up -d` (starts PostgreSQL **and** Mailpit), then `npm run dev`
2. open **`http://localhost:3000`** → Log in → type any e-mail (even made up, e.g. `a@b.be`) → Send
   (tip: set `DEV_LOGIN_EMAIL` in `.env.local` to have it pre-filled)
3. open the Mailpit inbox: **`http://localhost:8025`** → the mail "Your bel-events login" → click **Log in**
4. you're back on the site, logged in (valid 30 days; log out on the Profile page)

Gotchas:
- **use `localhost:3000`, not `10.0.0.31:3000`**: the link in the mail is built from `BETTER_AUTH_URL`
  (`http://localhost:3000`), and the browser keeps one login cookie per address. Log in via `10.0.0.31` and the link
  logs you in on `localhost`: on `10.0.0.31` you stay logged out
- "Invalid origin" (403) when sending the form from an address other than `localhost`: that address must be in
  `src/lib/dev-hosts.ts` (`10.0.0.31` is), then restart `npm run dev`
- no mail in Mailpit: check that its container runs (`docker ps` → `…-mailpit-1`) and that `.env.local` has
  `SMTP_HOST=localhost`, `SMTP_PORT=1025`

---

# Decisions

## Login (2026-11-30)
- **Method: magic link only.** The login mail contains a link, no 6-digit code yet.
  - library: **Better Auth**, `magicLink` plugin only
  - the 6-digit code (`emailOTP` plugin) can be added later: a few lines of config, the code in the mail and a code
    field on `/login`; users and sessions stay as they are. It's **needed before the mobile app** (see
    `mobile-app-specs.md`)
  - known limits of link only: the user is logged in on the device where the mail is opened, and a mail scanner
    could use up the link (mitigated by the "Log in" button on the confirm page, see part B)
- **Mail service (prod): Resend**, free tier 3 000 mails/month, max 100/day (see "E-mail sending")
  - sent through Resend's **SMTP** with `nodemailer`, so the provider stays swappable via env variables
  - dev uses **Mailpit** (no real mails)
  - trade-off accepted: US company, so the e-mail addresses we send to pass through the US (mention it in the
    privacy policy later)
  - sender: **`login@email.supertoaster.be`**, a subdomain used only for sending (Resend recommends a subdomain):
    - no website, mailbox or VPS needed: it only exists through the DNS records Resend asks for
    - the records stay away from the normal `supertoaster.be` mailbox; roughly (Resend shows the exact ones):

      | Type | Name | Purpose |
      |---|---|---|
      | TXT | `resend._domainkey.email` | DKIM: proves the mail really comes from us |
      | MX | `send.email` | bounces (invalid addresses) go back to Resend |
      | TXT | `send.email` | SPF: Resend may send for this domain |
      | TXT | `_dmarc.email` (optional) | DMARC: what inboxes do with mail that fails the checks |
    - it can't receive mail (no-reply); add a `Reply-To` with a real address if replies are wanted
    - easy to change once the final project domain exists (`project name.md`)
  - to do at deploy (step 9): Resend account, add the sending domain, SPF + DKIM (+ DMARC) DNS records, `SMTP_*`
    variables in Coolify
- **Session length: 30 days**, stored in the database (`auth_sessions`)
- **Google login: later**, with Sign in with Apple once there's an iOS app → `google login.md`
- **Mobile app: later** → `mobile app.md` (adds the 6-digit code first)

## Where things go on the site (2026-11-30)
- **Top bar, right container** (`src/components/site-header.tsx`, it only holds `<LanguageSwitcher />` for now):
  `[EN ▾] [Log in]`, Log in last (far right, the usual place)
- **Logged in:** "Log in" becomes a **"Profile" button** (same on every screen size). It opens its **own page**,
  `/[locale]/profile`, showing the user's **e-mail** and a **"Log out"** button; room there later for liked events,
  delete my account…
  ```
  logged out:  bel-events          [EN ▾]  [Log in]
  logged in:   bel-events          [EN ▾]  [Profile]

  /en/profile
  ─────────────────────────────────────
  Profile
  E-mail: louis@example.be
  [Log out]
  ```
- **Login on a separate page**, no modal over the list (simpler: one page, no intercepting route like the event
  details)
- **URLs:** every page carries the language (task 019), texts in `translations/*.json`
  ```
  /[locale]/login           e-mail field + [Send login mail], then "Check your mail"
  /[locale]/login/verify    page opened by the mail link: [Log in] button (against mail scanners)
  /[locale]/profile         e-mail + [Log out]
  ```
- **After logging in: back where the user was**, filters and page included. The "Log in" button passes the current
  URL to `/[locale]/login` (e.g. `?redirect=/en/events?venue=ab&page=3`), it travels in the mail link as Better
  Auth's `callbackURL`; only paths on our own site are accepted (starting with `/`, not `//`), so the link can't
  send anyone to another site
- **Like / dislike / interested:** on each event card (`src/components/event-card.tsx`), but that's the next task
- **Technical constraint (Cache Components):** the header is part of the static page shell built at `npm run build`.
  Reading the session needs the cookie (dynamic), so the login / profile button is its **own small component
  wrapped in `<Suspense>`**. Otherwise every page loses its static shell.
  ```tsx
  // src/components/site-header.tsx (sketch)
  <div className="flex items-center gap-2">
    <LanguageSwitcher />
    <Suspense fallback={<LoginButton />}>
      <AccountButton />   {/* server component: auth.api.getSession(...) → "Log in" or "Profile" */}
    </Suspense>
  </div>
  ```

---

## Part A: analysis, which login method?

Goal: the **simplest for the user** (no password to invent, few steps, works on phone and laptop), while staying
simple and safe to build and run on our VPS.

### The options

| Method | What the user does | User effort | Build / run effort | Main catch |
|---|---|---|---|---|
| **Password** | invents a password, confirms it, forgets it, resets it | high | medium: hashing, reset flow (which needs e-mail anyway), brute-force protection | the worst user experience, and we store a secret that can leak |
| **Magic link** ✅ chosen (one-time link by e-mail) | types e-mail → opens mailbox → clicks link | low | low–medium: needs an e-mail sending service | the link opens in the device where the mail is read (asked on laptop, mail read on phone → logged in on the phone); some company mail scanners "click" links before the user does |
| **E-mail code** (one-time code, OTP) | types e-mail → reads a 6-digit code → types it on the same page | low | same as magic link | one extra step (typing the code), but it works across devices and scanners can't consume it; added later, before the mobile app |
| **Google / Apple login** (OAuth) | clicks "Continue with Google", picks account | lowest (if already logged in to Google) | medium: Google Cloud console app, redirect URLs per domain; Apple needs a paid developer account (99 $/year) | not everybody wants to link Google; users without Google need another way anyway |
| **Passkeys** (Face ID / fingerprint, WebAuthn) | taps fingerprint | lowest once set up | medium–high | needs an existing account first + a recovery path (e-mail), so it's an **add-on**, not a first login method |

The user never creates an account: the **first** login creates it. No password, no "sign up" page. Passwords:
never.

The login mail:
```
Subject: Your bel-events login

  [ Log in to bel-events ]      ← button = magic link

  Valid for 15 minutes. If you didn't ask for this, ignore this e-mail.
```

### Library or hand-made?

| | Hand-made | **Better Auth** ✅ chosen | Auth.js (NextAuth v5) | Hosted (Clerk, Supabase Auth, Firebase Auth, Auth0) |
|---|---|---|---|---|
| what it is | our own code: tokens, cookies, sessions | TypeScript auth library, works with Next.js + Drizzle + PostgreSQL | the older classic Next.js auth library; its team joined Better Auth in 2025, new projects are pointed to Better Auth | a company runs the login for us |
| magic link | write it (~150 lines) | `magicLink` plugin | "Email" provider | yes |
| e-mail code | write it | `emailOTP` plugin | not built in | yes |
| Google later | a lot of work (OAuth is easy to get wrong) | a few lines of config | a few lines | yes |
| **mobile app later** | write it all again | Expo plugin + bearer tokens | weak: built around browser cookies | yes, ready-made mobile SDKs |
| MCP later | write it | has an OAuth/MCP plugin | – | depends |
| users stored in | our PostgreSQL | our PostgreSQL | our PostgreSQL | their servers (often US), synced to ours |
| cost | 0 | 0 | 0 | free tier, then per user/month |

Why Better Auth: hosted services are the easiest for mobile, but users live outside our database, often outside
the EU, and it costs money per user once the app grows. Self-hosted login servers like Keycloak / Zitadel /
Authentik run fine on Coolify but are a whole extra system: overkill here. Auth is security code where small
mistakes (token not single-use, cookie without `HttpOnly`, timing leaks…) become real holes; a library that
thousands of projects use is safer than our own. To still *learn* what happens, the section "How it works under
the hood" below shows the mechanism in plain code. (Exact API names: check the Better Auth docs when we start
part B; the library moves fast.)

### E-mail sending
We need a service that sends the mails (sending directly from the VPS ends up in spam).

Free tiers as found on 2026-11-30 (from 2026 comparison articles, not the official pricing pages: check before
relying on them):

| Service | Free tier | Company / data | Note |
|---|---|---|---|
| Brevo (ex-Sendinblue) | 300 mails/day (~9 000/month), no end date | France (EU) | simple SMTP, biggest daily limit |
| Mailjet | 6 000/month, max 200/day | France (EU), owned by Sinch | biggest monthly allowance |
| Mailtrap | 4 000/month, max 150/day | EU-based company | also known for its mail-testing tools |
| **Resend** ✅ chosen | 3 000/month, max 100/day, 3 domains | US | simplest API, very popular with Next.js; SMTP available too |
| SMTP2GO | 1 000/month, max 200/day | New Zealand | reliable, small allowance |
| Postmark | 100/month | US | best deliverability, free tier only good for testing |

How many mails we need: **one per login**. With 30-day sessions, even a few hundred active users send a handful
of mails a day: the free tier is enough for a long time.

Sources: [unspam.email](https://unspam.email/articles/transactional-email-services),
[Meta Box](https://metabox.io/free-transactional-email-services/),
[Sequenzy](https://www.sequenzy.com/blog/best-free-email-apis),
[SuprSend](https://www.suprsend.com/post/best-transactional-email-services),
[Lettr](https://lettr.com/blog/best-transactional-email-services/),
[Brevo blog](https://www.brevo.com/blog/best-transactional-email-api/)

**Dev (Mac):** no real mails. We add **Mailpit** to `docker-compose.yml`: a fake mail server that catches every
mail and shows it in a web inbox at `http://localhost:8025`. You see exactly the mail a user would get.

### Web first, mobile later
A mobile app (iOS + Android) is planned later (`mobile app.md`). Nothing for it is built in this task, but
the choices made now must not have to be undone then.

#### How login differs in a mobile app
| | Website | Mobile app |
|---|---|---|
| where the session lives | a cookie, sent by the browser automatically | no cookie jar: the app keeps a **token** in the phone's secure storage (iOS Keychain / Android Keystore) and sends it as `Authorization: Bearer …` |
| magic link | opens the website: fine | opens the **browser**, not the app, unless the domain is set up for *Universal Links* (iOS) / *App Links* (Android): two JSON files on the domain (`apple-app-site-association`, `assetlinks.json`) that say "this app may open these URLs" |
| 6-digit code | works | **works with no setup at all**, and iOS can fill in codes it finds in the Mail app |
| Google login | redirect to Google and back | native Google sign-in on the phone, the app sends Google's *ID token* to our server, which checks it |
| App Store rules | – | if the iOS app offers Google (or any other third-party) login, Apple also requires **Sign in with Apple** or an equivalent private option. E-mail login alone doesn't trigger that rule |
| account deletion | GDPR: on request | Apple **requires** a "delete my account" button inside the app |
| who calls the API | server components read the DB directly | the app can only call our **REST API** over HTTPS |

**Expo (React Native)** is the natural fit (`mobile-app-specs.md`): TypeScript like this project, one codebase for
iOS + Android, and Better Auth has an Expo plugin (`@better-auth/expo`) that stores the token in secure storage
and handles the "open the app from a link" part.

#### What that means for this task (costs nothing extra)
1. **Better Auth**: the same server, the same `users` table and the same login endpoints serve the website
   (cookie) and the app (bearer token, via its `bearer` plugin, turned on when the app arrives). Adding the
   6-digit code for the app is a plugin, not a rewrite.
2. **Sessions stored in the database** (`auth_sessions`), not self-contained JWTs: a lost phone can be logged
   out from the website ("log out everywhere" = delete its rows), and one session model covers both clients.
3. **Stable login URLs on the final domain** (`/[locale]/login/verify`). Later that URL can become a Universal
   Link: it opens the app when installed, the website otherwise. (Links sent from a temporary domain stop working
   after a domain change; they only live 15 minutes, so that's harmless.)
4. **Logic in `src/lib`, not inside pages.** For the next task (like / dislike / interested): put the code in plain
   functions like `setReaction(userId, eventId, "like")`. The website calls them (Server Action or route), the
   mobile app later goes through thin REST endpoints (`/api/me/reactions`), the MCP server calls the same
   functions. Server Actions alone would be web-only: a mobile app can't call them cleanly.
5. **"Delete my account"** goes on the later GDPR task list, it becomes mandatory with the app.

#### Not needed for mobile
- CORS: a native app is not a browser, CORS doesn't apply (it would only for an Expo *web* build).
- A separate auth server or a second users table: one Next.js app stays the single backend (D1).

---

## Part B: implementation (built 2026-11-30)

### Flow
```
 /[locale]/login                  POST /api/auth/sign-in/magic-link   mailbox
 ┌──────────────────┐  e-mail   ┌──────────────────────────┐  mail  ┌───────────┐
 │ [ you@mail.be ]  │ ────────▶ │ create token             │ ─────▶ │   link    │
 │ [Send login mail]│           │ store HASH, 15 min, 1×   │        └─────┬─────┘
 └──────────────────┘           └──────────────────────────┘              │ click
        │ "check your mail"                                               ▼
        │                                              /[locale]/login/verify: [Log in]
        ▼                                                                 │ POST (Server Action)
 ┌──────────────────────────────────────────────────────────────────────────────┐
 │ verify: hash matches? not expired? not used? → delete it                     │
 │ find or CREATE user by e-mail → create session row → Set-Cookie (HttpOnly)   │
 └──────────────────────────────────────────────────────────────────────────────┘
        ▼
 back to the page the user was on, header now shows [Profile]
```

### Files
| File | What it does |
|---|---|
| `src/db/schema.ts`, `drizzle/0002_auth_tables.sql` | the 4 login tables (see `documentation/database/schema.md`) |
| `src/lib/login/auth.ts` | Better Auth config: tables, 30-day sessions, `magicLink` plugin, `nextCookies` plugin; `getAuth()` |
| `src/lib/login/mail.ts` | the login mail (EN / FR / NL, text + HTML) and the link to our verify page |
| `src/lib/login/redirect.ts` | `safeRedirect()`: only paths on our own site |
| `src/lib/login/session.ts` | `getSession()` for server components |
| `src/lib/login/auth-client.ts` | Better Auth in the browser (`authClient.signIn.magicLink`, `authClient.signOut`) |
| `src/lib/mail.ts` | `sendMail()` over SMTP with `nodemailer` (dev: Mailpit, prod: Resend) |
| `src/app/api/auth/[...all]/route.ts` | every `/api/auth/*` URL (see `documentation/api-endpoints.md`) |
| `src/app/[locale]/login/` | `page.tsx` + `login-form.tsx`: e-mail field → "Check your mail" |
| `src/app/[locale]/login/verify/` | `page.tsx` + `verify-form.tsx` + `actions.ts`: the "Log in" button and its Server Action |
| `src/app/[locale]/profile/` | `page.tsx` + `logout-button.tsx`: e-mail + "Log out"; logged out → login page |
| `src/components/login-button.tsx`, `account-button.tsx`, `site-header.tsx` | `[EN ▾] [Log in]` / `[EN ▾] [Profile]` |
| `translations/*.json` | `header.login`, `header.profile`, `login.*`, `profile.*`, `loginMail.*` |
| `docker-compose.yml` | `mailpit` service: fake mail server, inbox at http://localhost:8025 |

The folder is `src/lib/login/`, not `src/lib/auth/`: `src/lib/auth.ts` already exists (the Bearer token check of
`POST /api/events/fetch`), and a file and a folder with the same name make `@/lib/auth` ambiguous.

### Tables (via Drizzle migration `0002_auth_tables`)
| table | one row per | main columns |
|---|---|---|
| `users` | person | `id`, `email` (unique), `name` (`""` for now), `email_verified`, `created_at` |
| `auth_sessions` | logged-in browser | `id`, `user_id`, `token` (the cookie's value), `expires_at`, `user_agent`, `ip_address` |
| `auth_verifications` | pending login mail | `identifier` (`magic-link:` + hash of the token), `value` (JSON with the e-mail), `expires_at` |
| `auth_accounts` | login method of a user | needed by Better Auth, used for Google later |

Two naming traps, both handled by giving Better Auth our own tables:
- **`sessions` already exists**: it holds the dates of an event (task 004). The login sessions are `auth_sessions`.
- **`user` is a reserved word in PostgreSQL** (`SELECT * FROM user` returns *the current DB user*, not the table).
  We use `users`.

Better Auth calls its tables `user`, `session`, `account`, `verification`. With Drizzle, we simply hand it our
table objects under those names, and the JS property names (`emailVerified`, `expiresAt`…) are the field names it
expects; the columns themselves are snake_case like the rest of the database:
```ts
// src/lib/login/auth.ts
database: drizzleAdapter(getDb(), {
  provider: "pg",
  schema: { user: users, session: authSessions, account: authAccounts, verification: authVerifications },
}),
```

### The config
```ts
// src/lib/login/auth.ts (shortened)
function createAuth() {
  return betterAuth({
    secret: env.betterAuthSecret,
    baseURL: env.betterAuthUrl,
    basePath: "/api/auth",
    database: drizzleAdapter(getDb(), { provider: "pg", schema: { /* see above */ } }),
    session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
    plugins: [
      magicLink({
        expiresIn: 15 * 60,
        storeToken: "hashed",
        sendMagicLink: async ({ email, token, metadata }) => {
          // our own verify page, not Better Auth's /api/auth/magic-link/verify (see "mail scanners" below)
          await sendLoginMail(email, locale, verifyPageUrl(env.betterAuthUrl, locale, token, redirect));
        },
      }),
      nextCookies(), // lets a Server Action set the session cookie
    ],
  });
}

export function getAuth() {
  instance ??= createAuth(); // created on the first call: `next build` needs no secret or database
  return instance;
}
```
- `updateAge: 1 day`: when a logged-in user comes back after more than a day, the 30 days start again. Someone who
  visits once a month stays logged in.
- `storeToken: "hashed"`: the database only has a SHA-256 of the link's token. Reading the database (a backup, a
  leak) doesn't let anyone log in. (The session `token` itself is stored as is: the cookie is also signed with
  `BETTER_AUTH_SECRET`, so a token alone isn't enough to forge a cookie.)
- `getAuth()` instead of `export const auth = betterAuth(…)`: same lesson as `getDb()` in task 008. `next build`
  loads every route file; creating the auth at import would read the secret and open the database during the build,
  which fails on Coolify.

### Mail scanners: why our own verify page
Better Auth's link is `GET /api/auth/magic-link/verify?token=…`: **opening** it logs in. Some company mail filters
open every link of a mail to check it, which would use up the one-time token before the user clicks. So the mail
links to our page `/[locale]/login/verify?token=…&redirect=…`, which only shows a **"Log in" button**. The button
runs a **Server Action** (a POST, which scanners don't do):
```ts
// src/app/[locale]/login/verify/actions.ts
"use server";
export async function verifyLogin(token: string, redirectTo: string, locale: string) {
  try {
    await getAuth().api.magicLinkVerify({ query: { token }, headers: await headers() });
  } catch {
    return { error: "invalid" }; // unknown, expired or already used
  }
  redirect(safeRedirect(redirectTo, `/${locale}/events`)); // outside the try: redirect() works by throwing
}
```
A **Server Action** is a function marked `"use server"` that a client component can call like a normal function;
Next.js turns the call into a POST to the server. `nextCookies()` copies the `Set-Cookie` that Better Auth produces
into the response.

### Back where the user was
1. the "Log in" button reads `window.location` at click time → `/en/login?redirect=/en/events?venue=ab&page=3`
2. the login form sends it as `metadata.redirect` with the e-mail; `sendMagicLink` puts it in the mail link
3. after "Log in", the Server Action redirects there

At every step `safeRedirect()` only accepts a path on our site: `/…` but not `//evil.example`, `/\evil.example` or
control characters (`/\t/evil.example` becomes `//evil.example` in a browser). Otherwise a crafted link
`/login?redirect=https://evil.example` would send the user to a fake site right after a real login.

Known limit: clicking "Log in" **before the page's JavaScript has loaded** follows the plain link `/login` (no
`redirect`), so the user lands on `/events` after logging in.

### The header: static shell + one dynamic button
```tsx
// src/components/site-header.tsx
<LanguageSwitcher />
<Suspense fallback={<LoginButton />}>
  <AccountButton />  {/* server component: getSession() → <LoginButton /> or a "Profile" link */}
</Suspense>
```
With Cache Components, the header is built once at `npm run build`. The session depends on the request's cookie,
so `AccountButton` runs per request inside `<Suspense>`: the page shows "Log in" immediately and swaps it for
"Profile" when the session is known. If the database is down, `AccountButton` logs the error and shows "Log in":
the event list keeps working.

### Env variables: where each value goes
| Variable | `.env.local` (Mac, ignored by git) | `.env.test` (committed) | Coolify (prod) | `.env.example` (committed) |
|---|---|---|---|---|
| `BETTER_AUTH_SECRET` | random (`openssl rand -hex 32`) | fixed test value | **new** random value | `change-me` |
| `BETTER_AUTH_URL` | `http://localhost:3000` | `http://localhost:3000` | `https://bel-events.supertoaster.be` | `http://localhost:3000` |
| `SMTP_HOST` | `localhost` (Mailpit) | `localhost` | `smtp.resend.com` | `localhost` |
| `SMTP_PORT` | `1025` | `1025` | `465` | `1025` |
| `SMTP_USER` | empty | – | `resend` | empty |
| `SMTP_PASSWORD` | empty | – | **the Resend API key** `re_…` | empty |
| `MAIL_FROM` | `bel-events <login@email.supertoaster.be>` | same | same | same |

The Resend API key **only** goes in Coolify: never in `.env.test` or `.env.example` (both committed, so it would
end up on GitHub). To test real sending from the Mac, put the Resend values in `.env.local` only, then put the
Mailpit values back.

### Protections
- **rate limit** (Better Auth, prod only, per IP, in memory): 5 login mails / verifications a minute. Per e-mail
  limits and a limit that survives a restart: `abuse protection.md`
- the same answer "Check your mail" whether the e-mail is known or not
- the link token: 32 random characters, stored hashed, 15 minutes, single use (deleted on first use)
- cookie `better-auth.session_token`: `HttpOnly` (JavaScript can't read it: XSS), `SameSite=Lax` (not sent by
  forms posted from other sites: CSRF), `Secure` in prod (HTTPS only)
- Better Auth refuses a `POST` carrying a cookie from another site (`Origin` check)

### Tests
- `src/lib/login/redirect.test.ts`: `safeRedirect` keeps our paths, refuses other sites and the tricks above
- `src/lib/login/mail.test.ts`: the link to the verify page, the mail contains it, in 3 languages
- `src/lib/login/auth.test.ts` (test database, the mail is caught by a fake `sendMail`): the mail is sent in the
  user's language; only a hash is stored; a foreign `redirect` never reaches the link; the first login creates the
  user and a 30-day session; a link works only once; an unknown token is refused; a second login reuses the user
- manual, in a real (headless) browser against `npm run dev` + Mailpit: events with filters → Log in → mail →
  link → Log in → back on the filtered page, header shows Profile; the same link again → "expired or already used";
  Profile → e-mail + Log out → header shows Log in; `/en/profile` logged out → login page

### Steps
1. Mailpit in `docker-compose.yml` + `src/lib/mail.ts` ✅
2. Better Auth installed, config, Drizzle tables, migration `0002_auth_tables` ✅
3. `src/app/api/auth/[...all]/route.ts` ✅
4. `/[locale]/login` and `/[locale]/login/verify` pages, back to the `redirect` URL after login ✅
5. header `[EN ▾] [Log in]` / `[EN ▾] [Profile]`, `/[locale]/profile` page with "Log out" ✅
6. env variables in `.env.example`, `.env.test`, `.env.local` ✅ · Coolify 🔲 (step 9)
7. tests + manual test of the full flow with Mailpit ✅
8. docs: `documentation/database/schema.md`, `migrations.md`, `documentation/api-endpoints.md`, `website-specs.md` ✅
9. prod 🔲 (done by hand, in this order: each part needs the one before it)

   **A. Resend: add the sending domain** ✅
   - [x] Resend → **Domains** → **Add domain** → name `email.supertoaster.be`, region **EU (Ireland, `eu-west-1`)**
     (users and server are in Belgium) → Add
   - [x] keep the page with the DNS records open (Resend shows 3–4 records: MX + TXT for SPF on `send.email`,
     TXT for DKIM on `resend._domainkey.email`, optionally TXT for DMARC)

   **B. DNS: add the records at the provider of `supertoaster.be` (OVH)** ✅
   - [x] in the DNS zone of `supertoaster.be`, add **each** record exactly as Resend shows it (type, name, value,
     MX priority `10`)
     - name field: most providers add `.supertoaster.be` themselves, so type `send.email`, not
       `send.email.supertoaster.be` (otherwise it becomes `send.email.supertoaster.be.supertoaster.be`)
     - copy the DKIM value in one piece (long `p=MIGf…` string, no spaces / line breaks)
     - DMARC: if Resend doesn't show one, add TXT `_dmarc.email` = `v=DMARC1; p=none;` (only reports, blocks
       nothing; improves deliverability to Gmail / Outlook)
     - don't touch the existing records of `supertoaster.be` (the main mail keeps working: we only add records
       under `email.`)
   - [x] Resend → Domains → `email.supertoaster.be` → **Verify DNS records**, wait until every record and the
     domain show **Verified** (minutes, up to a few hours)
     - check from the Mac: `dig +short TXT resend._domainkey.email.supertoaster.be` must print the DKIM value

   **C. Resend: API key** ✅
   - [x] Resend → **API keys** → **Create API key** → name `bel-events-prod` → Create
     - the domain can only be chosen with the **Sending access** permission, among domains that already exist;
       without a choice the key works for **all domains** (fine, it covers `email.supertoaster.be`)
     - later (safer): a new key with **Sending access → `email.supertoaster.be`** only, put it in Coolify, delete
       the old one 🔲
   - [x] copy the key `re_…` straight into Coolify (step D): Resend shows it **once**; don't paste it in a file,
     a chat or a commit

   **D. Coolify: environment variables of `bel-events-app`** 🔲
   - [x] on the Mac: `openssl rand -hex 32` → a new secret for prod (never reuse the `.env.local` one)
   - [x] Coolify → project `bel-events` → `bel-events-app` → **Environment Variables** → add (runtime, **not**
     "build variable": the app reads them while running):

     | Name | Value |
     |---|---|
     | `BETTER_AUTH_SECRET` | the `openssl` output |
     | `BETTER_AUTH_URL` | `https://bel-events.supertoaster.be` |
     | `SMTP_HOST` | `smtp.resend.com` |
     | `SMTP_PORT` | `465` |
     | `SMTP_USER` | `resend` |
     | `SMTP_PASSWORD` | the Resend API key `re_…` |
     | `MAIL_FROM` | `bel-events <login@email.supertoaster.be>` |

   - [ ] `MAIL_FROM` changed from `login@mail.…` to `login@email.supertoaster.be`, **Build time: not available**
     (runtime only) → Update Variable → **Redeploy** (a running container doesn't see new or changed variables)
   - [ ] check in Coolify → `bel-events-app` → **Terminal**:
     `printenv | grep -E "MAIL|SMTP|BETTER_AUTH_URL" | sed 's/\(SMTP_PASSWORD=re_....\).*/\1…/'`
     (the `sed` hides the API key) → `MAIL_FROM=bel-events <login@email.supertoaster.be>`

   **E. Deploy and test** 🔲
   - [x] push `main` to GitHub (Coolify builds from it), then Coolify → `bel-events-app` → **Deploy**
   - [x] deploy logs: the migrations run first (`0002_auth_tables`), then the server starts; if a migration fails
     the new container doesn't start and the old one keeps running
   - [ ] https://bel-events.supertoaster.be → **Log in** → a real address → the mail arrives (also check spam) →
     click the link → header shows **Profile**
   - [ ] Resend → **Emails**: the mail is listed as **Delivered**
   - [ ] the same link a second time → "expired or already used"; Profile → **Log out** → header shows **Log in**
   - [ ] when all of the above is ✅: tick step 6 (Coolify) and step 9, rename the task to ✅, update
     `website-specs.md` status

### Debugging the login mail in prod
The form shows "The mail couldn't be sent" for **any** failed request, so first find out which one:
1. browser DevTools → **Network** → the `sign-in/magic-link` request → status:
   - **403** "Invalid origin": `BETTER_AUTH_URL` doesn't match the address in the browser exactly
   - **429**: rate limit (5 a minute per IP), wait a minute
   - **500**: the server failed, usually SMTP → step 2
2. Coolify → `bel-events-app` → **Logs**, submit the form again: Better Auth logs the SMTP error
   (`ERROR [Better Auth]: … Message failed: …`)
3. common SMTP errors:
   - `550 The … domain is not verified`: the `MAIL_FROM` domain isn't the one verified in Resend (2026-12-01:
     `MAIL_FROM` in Coolify was still on `mail.` while Resend has `email.supertoaster.be`)
   - `535` / invalid API key: `SMTP_PASSWORD` is wrong
   - `ETIMEDOUT` / `Greeting never received`: the VPS host blocks port 465 → `SMTP_PORT=587`
   - `Missing environment variable …`: not set in Coolify (or set but the app wasn't restarted)
4. Resend → **Emails / Logs**: if the attempt isn't listed, it never reached Resend (network / port)

### Out of scope (next tasks)
- like / dislike / interested buttons + `user_event_reactions` table + the liked/disliked filter
  (logic in `src/lib`, so the mobile app and the MCP can reuse it, see "Web first, mobile later")
- 6-digit code (`emailOTP`), before the mobile app → `mobile app.md`
- mobile app: Expo, Better Auth bearer + Expo plugins, Universal Links / App Links
- Google login (+ Sign in with Apple once there's an iOS app) → `google login.md`; passkeys
- MCP authentication (OAuth for MCP clients) → `MCP v2 - authenticated.md`
- delete my account (GDPR: needed before real users, add a later task)
