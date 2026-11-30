# LATER: "Continue with Google" (+ Sign in with Apple)

> **Status: later** (decided 2026-11-30 in task 013). Not planned yet. Comes after the e-mail login of task 013.

## Why
E-mail login (task 013) needs a mail round trip. A "Continue with Google" button on `/login` is the biggest
convenience win: one click for anybody already logged in to Google.

## What it involves (high level)
- Better Auth already in place (task 013): Google is a **social provider**, a few lines of config
  (`socialProviders: { google: { clientId, clientSecret } }`), stored in the existing `auth_accounts` table
- a Google Cloud console project: OAuth client, consent screen, redirect URL per domain
  (`https://<domain>/api/auth/callback/google`, plus `http://localhost:3000/...` for dev)
- env variables `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` in `.env.example` + Coolify
- same e-mail = same user: someone who first logged in by e-mail and later with Google keeps one account
  (Better Auth "account linking", to check in its docs)

## Mobile app ⇒ Apple too
- In the app: native Google sign-in, the app sends Google's *ID token* to our server, which checks it.
- **App Store rule:** an iOS app offering Google (or any third-party) login must also offer **Sign in with Apple**
  (Apple developer account, 99 $/year). Plan both together, once the mobile app is coming
  (see `LATER - mobile app.md` and `documentation/specs/mobile-app-specs.md`).

## Done when
- [ ] 🔲 "Continue with Google" on `/login` works in dev and prod
- [ ] 🔲 an existing e-mail user logging in with the same Google address gets the same account
- [ ] 🔲 Sign in with Apple, if the iOS app exists by then
