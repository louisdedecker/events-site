# Mobile app specs

A mobile app (iOS + Android) is planned for **later**. Nothing is built yet; this file collects what's decided so
the web choices made now don't have to be undone.

## Features
- the same as the website for now (see `website-specs.md`): list of events with filters, login, like / dislike /
  interested

## Tech
- **React Native**; **Expo** is the natural fit (TypeScript like this project, one codebase for iOS + Android,
  Better Auth has an Expo plugin `@better-auth/expo`). Not formally decided yet.
- the app talks to the backend only through the **REST API** over HTTPS (it can't use Server Components or Server
  Actions): see `api-specs.md`
- one backend: no separate auth server or second users table (D1)

## Artist previews (from task 035)
- the app calls the same `GET /api/artist-audio?name=…` as the website (one contract, the caching and the
  Deezer / iTunes logic stay on the server)
- `deezer` → `react-native-webview` with `widgetUrl`; `itunes` → `expo-audio`, one clip at a time, with the
  "Listen on Apple Music" links and the iTunes credit; sample code in `documentation/artist-audio-previews.md` §5

## Login (from task 013)
- the session is a **token** kept in secure storage (iOS Keychain / Android Keystore), sent as
  `Authorization: Bearer …` (Better Auth `bearer` plugin, turned on when the app arrives)
- the **6-digit e-mail code** works in the app with no setup; the website starts with the magic link only
  (task 013 decision), so the code (Better Auth `emailOTP` plugin) must be **added before the app**
- the magic link opens the app only once the domain is set up for Universal Links (iOS) / App Links (Android)
  (`apple-app-site-association`, `assetlinks.json`); login URLs stay stable on the final domain for this
- sessions are stored in the database, so a lost phone can be logged out from the website
- CORS doesn't apply to a native app

## App Store rules to remember
- offering Google (or any third-party) login on iOS also requires **Sign in with Apple** → plan both together
- Apple **requires** a "delete my account" button inside the app
