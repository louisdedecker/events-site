# 013 - 🔲 - website - authentication

Status: **planned, not started**. Part A (analysis) is done ✅; all decisions are made (see "# Decisions") ✅;
part B (implementation) is next 🔲.

## Why
`documentation/specs/website-specs.md` says logged-in users get extra buttons on every event: **like**, **dislike** (hides the event, with a
filter to see them again) and **will attend**. To store those per person we need to know who the visitor is:
a `users` table and a way to log in. The MCP server (`LATER - MCP server.md`) will need the same users later.

This task only covers **logging in and out**. The like / dislike / attend buttons and their table are the next task.

---

# Decisions
- **Method: magic link only** (2026-11-30). The login mail contains a link, no 6-digit code yet.
  - library: **Better Auth**, `magicLink` plugin only
  - the 6-digit code (`emailOTP` plugin) can be added later: a few lines of config, the code in the mail and a code
    field on `/login`; users and sessions stay as they are. It's **needed before the mobile app** (see
    `mobile-app-specs.md`)
  - known limits of link only: the user is logged in on the device where the mail is opened, and a mail scanner
    could use up the link (mitigated by the "Log in" button on the confirm page, see part B)
  - wherever part B below mentions the code / `emailOTP`, that part is postponed
- **Mail service (prod): Resend** (2026-11-30), free tier 3 000 mails/month, max 100/day (see "E-mail sending")
  - sent through Resend's **SMTP** with `nodemailer`, so the provider stays swappable via env variables
  - dev keeps using **Mailpit** (no real mails)
  - trade-off accepted: US company, so the e-mail addresses we send to pass through the US (mention it in the
    privacy policy later)
  - sender: **`login@mail.supertoaster.be`**, a subdomain used only for sending (Resend recommends a subdomain):
    - no website, mailbox or VPS needed: it only exists through the DNS records Resend asks for
    - the records stay away from the normal `supertoaster.be` mailbox; roughly (Resend shows the exact ones):

      | Type | Name | Purpose |
      |---|---|---|
      | TXT | `resend._domainkey.mail` | DKIM: proves the mail really comes from us |
      | MX | `send.mail` | bounces (invalid addresses) go back to Resend |
      | TXT | `send.mail` | SPF: Resend may send for this domain |
      | TXT | `_dmarc.mail` (optional) | DMARC: what inboxes do with mail that fails the checks |
    - it can't receive mail (no-reply); add a `Reply-To` with a real address if replies are wanted
    - easy to change once the final project domain exists (`LATER - project name.md`)
  - to do at deploy (step 9): Resend account, add the sending domain, SPF + DKIM (+ DMARC) DNS records, `SMTP_*`
    variables in Coolify
- **Session length: 30 days** (2026-11-30), stored in the database (`auth_sessions`)
- **Google login: later** (2026-11-30), with Sign in with Apple once there's an iOS app → `LATER - google login.md`
- **Mobile app: later** (2026-11-30) → `LATER - mobile app.md` (adds the 6-digit code first)

---

# Where things go on the site

## Already decided ✅
- **"Log in" button: top bar, right container**, next to the language button (`website-specs.md` → Authentication).
  The container exists: `src/components/site-header.tsx`, it only holds `<LanguageSwitcher />` for now.
- **Logged in:** the same spot shows the user and a "Log out" (part B, step 5).
- **Like / dislike / will attend:** on each event card (`src/components/event-card.tsx`), but that's the next task,
  not this one.
- **Technical constraint (Cache Components):** the header is part of the static page shell built at `npm run build`.
  Reading the session needs the cookie (dynamic), so the login / account part is its **own small component wrapped
  in `<Suspense>`**. Otherwise every page loses its static shell.
  ```tsx
  // src/components/site-header.tsx (sketch)
  <div className="flex items-center gap-2">
    <LanguageSwitcher />
    <Suspense fallback={<LoginButton />}>
      <AccountMenu />   {/* server component: auth.api.getSession(...) → "Log in" or the account menu */}
    </Suspense>
  </div>
  ```

## Decisions on the layout ✅ (2026-11-30)
1. ~~**Order in the right container:** `[EN] [Log in]` or `[Log in] [EN]`?~~ → decided (2026-11-30): `[EN ▾] [Log in]`,
   Log in last (far right, the usual place) ✅
2. ~~**Logged in, on mobile:** the bar is 56 px high, a full e-mail + "Log out" + language doesn't fit on a phone.~~
   → decided (2026-11-30): once logged in, "Log in" becomes a **"Profile" button** (same on every screen size);
   the profile shows the user's **e-mail** and a **"Log out"** button ✅
   ```
   logged out:  bel-events          [EN ▾]  [Log in]
   logged in:   bel-events          [EN ▾]  [Profile]  → e-mail + [Log out]
   ```
   2b. ~~**Profile: dropdown menu or page?**~~ → decided (2026-11-30): the "Profile" button opens its **own page**,
   `/[locale]/profile` (`/en/profile`, …), showing the e-mail and a "Log out" button; room there later for liked
   events, delete my account… ✅
   ```
   bel-events          [EN ▾]  [Profile]
   ─────────────────────────────────────
   Profile
   E-mail: louis@example.be
   [Log out]
   ```
3. ~~**Login page URL**~~ → decided (2026-11-30): every page carries the language (task 019), texts in
   `translations/*.json` ✅
   ```
   /[locale]/login           e-mail field + [Send login mail], then "Check your mail"
   /[locale]/login/verify    page opened by the mail link: [Log in] button (against mail scanners)
   /[locale]/profile         e-mail + [Log out]
   ```
4. ~~**Separate page or modal?**~~ → decided (2026-11-30): a **separate page** (`/[locale]/login`), no modal over the
   list (simpler: one page, no intercepting route like the event details) ✅
5. ~~**After logging in:** back to the page the user was on, or always `/events`?~~ → decided (2026-11-30): **back
   where they were**, filters and page included. The "Log in" button passes the current URL to `/[locale]/login`
   (e.g. `?redirect=/en/events?venue=ab&page=3`), it travels in the mail link as Better Auth's `callbackURL`; only
   paths on our own site are accepted (starting with `/`, not `//`), so the link can't send anyone to another site ✅

---

## Part A: analysis, which login method?

Goal: the **simplest for the user** (no password to invent, few steps, works on phone and laptop), while staying
simple and safe to build and run on our VPS.

### The options

| Method | What the user does | User effort | Build / run effort | Main catch |
|---|---|---|---|---|
| **Password** | invents a password, confirms it, forgets it, resets it | high | medium: hashing, reset flow (which needs e-mail anyway), brute-force protection | the worst user experience, and we store a secret that can leak |
| **Magic link** (one-time link by e-mail) | types e-mail → opens mailbox → clicks link | low | low–medium: needs an e-mail sending service | the link opens in the device where the mail is read (asked on laptop, mail read on phone → logged in on the phone); some company mail scanners "click" links before the user does |
| **E-mail code** (one-time code, OTP) | types e-mail → reads a 6-digit code → types it on the same page | low | same as magic link | one extra step (typing the code), but it works across devices and scanners can't consume it |
| **Google / Apple login** (OAuth) | clicks "Continue with Google", picks account | lowest (if already logged in to Google) | medium: Google Cloud console app, redirect URLs per domain; Apple needs a paid developer account (99 $/year) | not everybody wants to link Google; users without Google need another way anyway |
| **Passkeys** (Face ID / fingerprint, WebAuthn) | taps fingerprint | lowest once set up | medium–high | needs an existing account first + a recovery path (e-mail), so it's an **add-on**, not a first login method |

### Answer to "is a one-time link simply the simplest?"
Almost. A magic link alone is the simplest **to explain**, but it has two real-world traps (wrong device, mail
scanners). The usual fix, used by Slack, Notion, Linear…: **one e-mail containing both the link and a 6-digit code**.

```
Subject: Your bel-events login

  [ Log in to bel-events ]      ← button = magic link (same device: one click)

  Or type this code: 482 913    ← works if you read the mail on another device

  Valid for 15 minutes. If you didn't ask for this, ignore this e-mail.
```

The user never creates an account: the **first** login creates it. No password, no "sign up" page.

### Recommendation
1. **Now: e-mail link + code** in one mail ("passwordless e-mail login").
2. **Later, optional:** "Continue with Google" button on the same page (biggest convenience win for little code,
   once the library is in place). Passkeys even later.
3. **Never:** passwords.

### Library or hand-made?

| | Hand-made | **Better Auth** (recommended) | Auth.js (NextAuth v5) | Hosted (Clerk, Supabase Auth, Firebase Auth, Auth0) |
|---|---|---|---|---|
| what it is | our own code: tokens, cookies, sessions | TypeScript auth library, works with Next.js + Drizzle + PostgreSQL | the older classic Next.js auth library; its team joined Better Auth in 2025, new projects are pointed to Better Auth | a company runs the login for us |
| magic link | write it (~150 lines) | `magicLink` plugin | "Email" provider | yes |
| e-mail code | write it | `emailOTP` plugin | not built in | yes |
| Google later | a lot of work (OAuth is easy to get wrong) | a few lines of config | a few lines | yes |
| **mobile app later** | write it all again | Expo plugin + bearer tokens | weak: built around browser cookies | yes, ready-made mobile SDKs |
| MCP later | write it | has an OAuth/MCP plugin | – | depends |
| users stored in | our PostgreSQL | our PostgreSQL | our PostgreSQL | their servers (often US), synced to ours |
| cost | 0 | 0 | 0 | free tier, then per user/month |

**Recommendation: Better Auth.** (Hosted services are the easiest for mobile, but users live outside our
database, often outside the EU, and it costs money per user once the app grows. Self-hosted login servers
like Keycloak / Zitadel / Authentik run fine on Coolify but are a whole extra system: overkill here.)
See also "Web first, mobile later" below: Better Auth is the choice that keeps that door open. Auth is security code where small mistakes (token not single-use, cookie
without `HttpOnly`, timing leaks…) become real holes; a library that thousands of projects use is safer than our
own. To still *learn* what happens, the section "How it works under the hood" below shows the mechanism in plain
code. (Exact API names: check the Better Auth docs when we start part B; the library moves fast.)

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
| SMTP of the existing mail host | depends | – | fine to start, often low limits |

How many mails we need: **one per login**. With long sessions, even a few hundred active users send a handful
of mails a day: every free tier above is enough for a long time.

We send through **SMTP** (`nodemailer`), so switching provider later = changing the `SMTP_*` env variables in
Coolify, no code change.

Sources: [unspam.email](https://unspam.email/articles/transactional-email-services),
[Meta Box](https://metabox.io/free-transactional-email-services/),
[Sequenzy](https://www.sequenzy.com/blog/best-free-email-apis),
[SuprSend](https://www.suprsend.com/post/best-transactional-email-services),
[Lettr](https://lettr.com/blog/best-transactional-email-services/),
[Brevo blog](https://www.brevo.com/blog/best-transactional-email-api/)

Whatever we pick: a domain with **SPF + DKIM** DNS records (the provider shows which ones to add), otherwise
mails land in spam.

**Dev (Mac):** no real mails. We add **Mailpit** to `docker-compose.yml`: a fake mail server that catches every
mail and shows it in a web inbox at `http://localhost:8025`. You see exactly the mail a user would get.

### Web first, mobile later
A mobile app (iOS + Android) is planned later. Nothing for it is built in this task, but the choices made now
must not have to be undone then.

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

Which mobile tech isn't decided; **Expo (React Native)** is the natural fit: TypeScript like this project, one
codebase for iOS + Android, and Better Auth has an Expo plugin (`@better-auth/expo`) that stores the token in
secure storage and handles the "open the app from a link" part.

#### What that means for this task (do it now, costs nothing extra)
1. **E-mail link + code**, not link only: the code is the login path that works on mobile from day one.
2. **Better Auth**: the same server, the same `users` table and the same login endpoints serve the website
   (cookie) and the app (bearer token, via its `bearer` plugin, turned on when the app arrives).
3. **Sessions stored in the database** (`auth_sessions`), not self-contained JWTs: a lost phone can be logged
   out from the website ("log out everywhere" = delete its rows), and one session model covers both clients.
4. **Stable login URLs on the final domain**, e.g. `https://<domain>/auth/verify?token=…`. Later that exact URL
   becomes a Universal Link: it opens the app when installed, the website otherwise. (Links sent from a temporary
   domain stop working after a domain change; they only live 15 minutes, so that's harmless.)
5. **Logic in `src/lib`, not inside pages.** For the next task (like / dislike / attend): put the code in plain
   functions like `setReaction(userId, eventId, "like")`. The website calls them (Server Action or route), the
   mobile app later goes through thin REST endpoints (`/api/me/reactions`), the MCP server calls the same
   functions. Server Actions alone would be web-only: a mobile app can't call them cleanly.
6. **Google later ⇒ Apple too** on iOS: plan both in the same later task, and only once the app is coming.
7. **"Delete my account"** goes on the later GDPR task list, it becomes mandatory with the app.

#### Not needed for mobile
- CORS: a native app is not a browser, CORS doesn't apply (it would only for an Expo *web* build).
- A separate auth server or a second users table: one Next.js app stays the single backend (D1).

---

## Part B: implementation plan (after the decisions)

### Flow
```
 /login                           POST /api/auth/...                 mailbox
 ┌──────────────────┐  e-mail   ┌──────────────────────────┐  mail  ┌───────────┐
 │ [ you@mail.be ]  │ ────────▶ │ create token + code      │ ─────▶ │ link+code │
 │ [Send login mail]│           │ store HASH, 15 min, 1×   │        └─────┬─────┘
 └──────────────────┘           └──────────────────────────┘              │
        │ "check your mail, or type the code:" [______]                   │ click / type code
        ▼                                                                 ▼
 ┌──────────────────────────────────────────────────────────────────────────────┐
 │ verify: hash matches? not expired? not used? → mark used                     │
 │ find or CREATE user by e-mail → create session row → Set-Cookie (HttpOnly)   │
 └──────────────────────────────────────────────────────────────────────────────┘
        ▼
 /events, now with "Logged in as you@mail.be · Log out" and (next task) like / dislike / attend
```

### New tables (via Drizzle migration, documented in `documentation/database/schema.md`)
| table | one row per | main columns |
|---|---|---|
| `users` | person | `id`, `email` (unique), `name` (optional), `email_verified`, `created_at` |
| `auth_sessions` | logged-in browser | `id`, `user_id`, `token` (stored hashed), `expires_at`, `user_agent`, `ip` |
| `auth_verifications` | pending login mail | `identifier` (e-mail), `value` (hashed token / code), `expires_at` |
| `auth_accounts` | login method of a user | needed by Better Auth for Google later |

Two naming traps, both handled by renaming the library's default tables:
- **`sessions` already exists**: it holds the dates of an event (task 004). The login sessions become
  `auth_sessions`.
- **`user` is a reserved word in PostgreSQL** (`SELECT * FROM user` returns *the current DB user*, not the table).
  Libraries' default table name `user` then needs quotes everywhere; we use `users`.

### Sample code (Better Auth, to verify against its docs)
```ts
// src/lib/auth/server.ts: the auth config, server side only
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { magicLink, emailOTP } from "better-auth/plugins";
import { db } from "@/db";
import { sendLoginMail } from "@/lib/mail";

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg" }),
  user: { modelName: "users" },
  session: { modelName: "auth_sessions", expiresIn: 60 * 60 * 24 * 30 }, // 30 days
  plugins: [
    magicLink({ expiresIn: 15 * 60, sendMagicLink: ({ email, url }) => sendLoginMail(email, { url }) }),
    emailOTP({ expiresIn: 15 * 60, sendVerificationOTP: ({ email, otp }) => sendLoginMail(email, { otp }) }),
  ],
});
```
```ts
// src/app/api/auth/[...all]/route.ts: ONE route file handles every /api/auth/* URL
import { auth } from "@/lib/auth/server";
import { toNextJsHandler } from "better-auth/next-js";
export const { GET, POST } = toNextJsHandler(auth);
```
```tsx
// src/app/events/page.tsx (server component): who is logged in?
const session = await auth.api.getSession({ headers: await headers() });
// session === null → anonymous visitor: show the list as today
// session.user.email → show "Log out" and (next task) the like / dislike / attend buttons
```
`[...all]` is a Next.js *catch-all* segment: `/api/auth/sign-in/magic-link`, `/api/auth/sign-out`, … all land in
that one file, and the library routes them internally. It fits D2 (everything API-ish under `/api`).

### How it works under the hood (what the library does for us)
```ts
import { randomBytes, createHash, randomInt } from "node:crypto";

// 1. user asks for a login mail
const token = randomBytes(32).toString("base64url");         // unguessable, goes in the link
const code  = String(randomInt(0, 1_000_000)).padStart(6, "0"); // goes in the mail as "482 913"
const hash  = (s: string) => createHash("sha256").update(s).digest("hex");
await db.insert(authVerifications).values({
  identifier: email, value: hash(token), expiresAt: in15Minutes(),
});
// we store only the HASH: someone who reads the database can't log in with it (same idea as passwords)

// 2. user clicks the link / types the code
//    → look up hash(token); reject if missing or expired; DELETE it (single use)
//    → find user by e-mail, or insert one (first login = sign-up)
//    → insert an auth_sessions row with a new random session token
//    → Set-Cookie: session=<token>; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000
```
Why each cookie flag: `HttpOnly` = JavaScript in the page can't read it (protects against XSS), `Secure` = only
sent over HTTPS, `SameSite=Lax` = not sent by forms posted from other sites (protects against CSRF).

Extra protections to check / configure:
- **rate limit** the "send mail" endpoint (per e-mail and per IP), otherwise anyone can make us spam an inbox
  (see `LATER - abuse protection.md`); a 6-digit code also needs a max number of wrong tries
- the same answer "Check your mail" whether the e-mail is known or not (don't reveal who has an account)
- mail scanners: the link opens a page with a **"Log in" button** (the GET only shows it; the POST logs in), so a
  scanner that only *opens* links doesn't use up the token

### Steps
1. Mailpit in `docker-compose.yml` + `src/lib/mail.ts` (`sendLoginMail`, SMTP via `nodemailer`; dev → Mailpit)
2. install Better Auth, config, generate the Drizzle schema for its tables (renamed), migration
3. `src/app/api/auth/[...all]/route.ts`
4. `/[locale]/login` page: e-mail field → "check your mail" (the code field comes later); `/[locale]/login/verify`:
   the link's confirm page with the "Log in" button; after login, back to the `redirect` URL
5. header on the website: `[EN ▾] [Log in]`, or `[EN ▾] [Profile]` once logged in (own component in `<Suspense>`);
   `/[locale]/profile` page: e-mail + "Log out"
6. env variables in `.env.example` + Coolify: `BETTER_AUTH_SECRET` (`openssl rand -hex 32`), `BETTER_AUTH_URL`,
   `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`
7. tests: mail content (link + code), login page states; manual test of the full flow with Mailpit
8. docs: `documentation/database/schema.md` (new tables), `documentation/api-endpoints.md` (`/api/auth/*`)
9. prod: DNS (SPF, DKIM) for the sending domain, Coolify env variables, test with a real inbox

### Out of scope (next tasks)
- like / dislike / attend buttons + `user_event_reactions` table + the liked/disliked filter
  (logic in `src/lib`, so the mobile app and the MCP can reuse it, see "Web first, mobile later")
- mobile app: Expo, Better Auth bearer + Expo plugins, Universal Links / App Links
- Google login (+ Sign in with Apple once there's an iOS app), passkeys
- MCP authentication (OAuth for MCP clients) → `LATER - MCP server.md`
- account page / delete my account (GDPR: needed before real users, add a later task)

---

## Open decisions for you
1. ~~**Method:** e-mail link + code, or link only?~~ → decided: magic link only, see "# Decisions" ✅
2. ~~**Library:** Better Auth, hand-made, or a hosted service?~~ → decided: Better Auth ✅
3. ~~**Mail service:** Brevo, Resend, or the SMTP of your current mail host?~~ → decided: Resend ✅
   Sender: `login@mail.supertoaster.be` ✅
4. ~~**Session length:** 30 days, or shorter?~~ → decided: 30 days ✅
5. ~~**Google login:** add a `LATER - google login.md` task now?~~ → yes, later stage ✅
6. ~~**Mobile app:** add a `LATER - mobile app.md` task now?~~ → yes, later stage ✅
