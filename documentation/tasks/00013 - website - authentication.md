# 00013 - website - authentication

Status: **planned, not started**. Part A (analysis) is done; the open decisions at the bottom must be answered
before part B starts.

## Why
`CLAUDE.md` says logged-in users get extra buttons on every event: **like**, **dislike** (hides the event, with a
filter to see them again) and **will attend**. To store those per person we need to know who the visitor is:
a `users` table and a way to log in. The MCP server (`LATER - MCP server.md`) will need the same users later.

This task only covers **logging in and out**. The like / dislike / attend buttons and their table are the next task.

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

| | Hand-made | **Better Auth** (recommended) | Auth.js (NextAuth v5) |
|---|---|---|---|
| what it is | our own code: tokens, cookies, sessions | TypeScript auth library, works with Next.js + Drizzle + PostgreSQL | the older classic Next.js auth library; its team joined Better Auth in 2025, new projects are pointed to Better Auth |
| magic link | write it (~150 lines) | `magicLink` plugin | "Email" provider |
| e-mail code | write it | `emailOTP` plugin | not built in |
| Google later | a lot of work (OAuth is easy to get wrong) | a few lines of config | a few lines |
| MCP later | write it | has an OAuth/MCP plugin | – |

**Recommendation: Better Auth.** Auth is security code where small mistakes (token not single-use, cookie
without `HttpOnly`, timing leaks…) become real holes; a library that thousands of projects use is safer than our
own. To still *learn* what happens, the section "How it works under the hood" below shows the mechanism in plain
code. (Exact API names: check the Better Auth docs when we start part B; the library moves fast.)

### E-mail sending
We need a service that sends the mails (sending directly from the VPS ends up in spam).

| Service | Free tier | Note |
|---|---|---|
| **Brevo** (ex-Sendinblue) | 300 mails/day | French company, data in the EU (GDPR, users are in Belgium) |
| Resend | 3 000/month, 100/day | very simple API, US company |
| Postmark | 100/month | best deliverability, paid after that |
| SMTP of the existing mail host | depends | fine to start, often low limits |

Whatever we pick: a domain with **SPF + DKIM** DNS records (the provider shows which ones to add), otherwise
mails land in spam.

**Dev (Mac):** no real mails. We add **Mailpit** to `docker-compose.yml`: a fake mail server that catches every
mail and shows it in a web inbox at `http://localhost:8025`. You see exactly the mail a user would get.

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
- **`sessions` already exists**: it holds the dates of an event (task 00004). The login sessions become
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
4. `/login` page: e-mail field → "check your mail" + code field; the link's confirm page
5. header on the website: "Log in" or "you@mail.be · Log out"
6. env variables in `.env.example` + Coolify: `BETTER_AUTH_SECRET` (`openssl rand -hex 32`), `BETTER_AUTH_URL`,
   `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`
7. tests: mail content (link + code), login page states; manual test of the full flow with Mailpit
8. docs: `documentation/database/schema.md` (new tables), `documentation/api-endpoints.md` (`/api/auth/*`)
9. prod: DNS (SPF, DKIM) for the sending domain, Coolify env variables, test with a real inbox

### Out of scope (next tasks)
- like / dislike / attend buttons + `user_event_reactions` table + the liked/disliked filter
- Google login, passkeys
- MCP authentication (OAuth for MCP clients) → `LATER - MCP server.md`
- account page / delete my account (GDPR: needed before real users, add a later task)

---

## Open decisions for you
1. **Method:** e-mail link + code (recommended), or link only?
2. **Library:** Better Auth (recommended), or hand-made to learn (more code, more risk)?
3. **Mail service:** Brevo (EU), Resend, or the SMTP of your current mail host? Which domain sends the mails
   (the final project name is still open, see `LATER - project name.md`)?
4. **Session length:** 30 days (recommended for a "browse events" site), or shorter?
5. **Google login:** add a `LATER - google login.md` task now?
