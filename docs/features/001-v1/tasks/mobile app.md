# LATER: mobile app (iOS + Android)

> **Status: later** (decided 2026-11-30 in task 013). Not planned yet. What's already decided is in
> `docs/features/001-v1/specs/mobile-app-specs.md`; this task is the work to build it.

## Why
The same features as the website (list of events with filters, login, like / dislike / interested) in a native
app.

## What it involves (high level)
- **Expo (React Native)**, TypeScript, one codebase for iOS + Android (not formally decided yet, see the spec)
- the app talks to the backend only through the **REST API** (no Server Components / Server Actions):
  every feature it needs must exist as an endpoint (e.g. `/api/me/reactions`)
  - task 028 (seen, like / dislike artist, interested) builds the website only: its REST endpoints
    (`/api/me/marks`, `/api/me/artists`…) are built here, over the same `src/lib/marks/` functions
- **login**, with the Better Auth server from task 013:
  - add the **6-digit e-mail code** (`emailOTP` plugin) first: the website starts with the magic link only
    (task 013 decision), and the code is the login that works in an app with no setup
  - `bearer` plugin on the server, `@better-auth/expo` in the app: the session token lives in secure storage
    (iOS Keychain / Android Keystore), sent as `Authorization: Bearer …`
  - optional: Universal Links (iOS) / App Links (Android) so the magic link opens the app
    (`apple-app-site-association`, `assetlinks.json` on the final domain)
- App Store rules: a **"delete my account"** button inside the app; Sign in with Apple if Google login is offered
  (see `google login.md`)
- Apple developer account (99 $/year), Google Play developer account (one-time 25 $)

## Done when
- [ ] 🔲 e-mail code login added to the website/backend
- [ ] 🔲 REST endpoints for task 028's marks (seen, artist like / dislike, interested)
- [ ] 🔲 app lists events with filters, logs in, seen / like / dislike artist / interested
- [ ] 🔲 "delete my account" in the app
- [ ] 🔲 published on the App Store and Google Play
