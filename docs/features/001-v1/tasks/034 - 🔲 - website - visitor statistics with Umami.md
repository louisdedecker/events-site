# 034 · Visitor statistics with Umami

# Status
- plan · done ✅
- where Umami runs, its address, filters, searches, clicks, privacy notice (decisions 5 to 10) · done ✅
- rule in `CLAUDE.md` ("# ANALYTICS") · done ✅
- A · Umami running, admin password changed 🔲
- B · tracker on every page of the website ✅ (active in prod once the variables are set, A)
- C · the login token never reaches Umami: checked locally with the real tracker ✅ · prod 🔲
- D · every clickable item counted: built ✅ · `error-retry` checked in the browser 🔲 (see F)
- E · filters and searches counted ✅
- F · prod check 🔲
- docs updated (`.env.example`, `project-documentation.md`, `website-specs.md`) ✅

# Why
We don't know how many people visit the site, which events they open, or whether they click through to the venues.
**Umami** is open-source web analytics: page views, visitors, referrers, countries, devices and custom events (clicks).

# High-level overview

```
browser ── GET script.js ─────────────▶ Umami ──▶ its own PostgreSQL
   │        (the "tracker")                ▲
   └── POST page view / click ─────────────┘
bel-events (Next.js): only puts the <script> tag in the page
```

1. **Run Umami** and create a "website" in it, which gives a **website id** (public: it is in the page's HTML).
2. **Add the tracker** to the root layout, only when the two `UMAMI_*` variables are set (so nothing in dev).
3. **Keep the login token out** of the statistics.
4. **Count every click** (an HTML attribute read by one listener), filter change and search.
5. Check in production.

What isn't measured: the REST API and the MCP server (the tracker runs in a browser; they have no page).

# Decisions

| # | Decision | Reason |
|---|---|---|
| 1 | Umami | your choice |
| 2 | `UMAMI_SCRIPT_URL` and `UMAMI_WEBSITE_ID`, read when a page is requested (not `NEXT_PUBLIC_…`) | `NEXT_PUBLIC_` values are frozen into the code at `npm run build`, so Coolify would need them as build arguments. Same pattern as the other variables (`src/lib/env.ts`) |
| 3 | `data-exclude-search="true"`: the part of the URL after `?` is never sent | `/login/verify?token=…` holds a login token, see part C. The filters and the search are in that part too, so they are sent as events instead (decision 7) |
| 4 | No e-mail, user id or `umami.identify()` | we add nothing that says who the visitor is (the search text can still contain anything a visitor types) |
| 5 | Self-hosted, as a Coolify service on the VPS | the visitor data stays with us, no subscription, and Coolify already runs everything else. In exchange: two more containers, one more database to back up and update |
| 6 | Address: `https://umami-analytics.supertoaster.be` | your choice |
| 7 | The filters **and the search text** are measured, as custom events (part E) | shows which venues and categories people look for, and what they want and can't find. `utm_…` campaign parameters stay lost (decision 3) |
| 8 | **Every item that can be clicked** records an event (part D), and every new feature does too (`CLAUDE.md`, "# ANALYTICS") | complete usage statistics, kept complete as the site grows |
| 9 | Our own click listener (`data-track`), not Umami's `data-umami-event` | on a same-tab link Umami's attribute causes a full page load, which breaks `<Link>` navigation, and the version we run only handles `<a>` and `<button>` ancestors |
| 10 | No privacy notice or consent banner for now | your choice. The tracker sets no cookies, but Umami receives the visitor's IP address and browser, and stores the search text, opened events and taps per visit. Whether Belgian rules require a notice or consent is not checked |

# Implementation

## A · Run Umami (Coolify)
Coolify has a ready-made Umami service. Its current template (checked 2026-12-02) starts two containers: Umami 3.5.0
and **its own** PostgreSQL 16, with generated passwords. `bel-events-db` is not touched. The template in our Coolify
(4.7.9) may hold another version.

**Checked 2026-12-02:** `https://umami-analytics.supertoaster.be` answers (`/script.js` and `/api/heartbeat`: 200). The
installed version is older than 3.5.0. Admin password change: not confirmed yet.

1. ✅ DNS: the address leads to Umami
2. ✅ Umami runs on its domain, over HTTPS
3. 🔲 Log in with `admin` / `umami` and **change the password at once**: the address is public
4. ✅ Umami → website id `9a484982-f6ea-474a-809e-f45b61064416` (public, not a secret)
5. 🔲 Coolify → `bel-events-app` → Environment Variables: the two variables below, then redeploy

```
UMAMI_SCRIPT_URL=https://umami-analytics.supertoaster.be/script.js
UMAMI_WEBSITE_ID=9a484982-f6ea-474a-809e-f45b61064416
```

Backups: Umami's database is a new one to back up, see [feature 007](../../007-backup-db/).

## B · The tracker

`src/lib/env.ts` (optional, so no `required()`):

```ts
/** Visitor statistics (task 034). Undefined = no tracker (dev). */
get umami(): { scriptUrl: string; websiteId: string } | undefined {
  const scriptUrl = process.env.UMAMI_SCRIPT_URL;
  const websiteId = process.env.UMAMI_WEBSITE_ID;
  return scriptUrl && websiteId ? { scriptUrl, websiteId } : undefined;
},
```

`src/components/analytics.tsx`, a Server Component:

```tsx
export async function Analytics() {
  await connection(); // read the variables per request, not at build time (like LastRefresh in the footer)
  const umami = env.umami;
  if (!umami) return null;
  return (
    <Script
      src={umami.scriptUrl}
      data-website-id={umami.websiteId}
      data-exclude-search="true"
      strategy="afterInteractive"
    />
  );
}
```

In `src/app/[locale]/layout.tsx`, at the end of `<body>`: `<Suspense fallback={null}><Analytics /></Suspense>`.
The `<Suspense>` is needed because of Cache Components: the layout is a static shell, this part streams in.

**How page views work in a single-page app:** a `<Link>` or `router.push()` doesn't load a new page. Umami's tracker
wraps `history.pushState` / `replaceState`, so it sees those navigations by itself; we write no code for it.
- opening the event overlay changes the URL to `/fr/events/<id>`: it counts as a page view of that event
- closing it (`router.back()`) counts as a page view of `/events` again (seen in the check, 2026-12-02)
- changing only what follows `?` (filters, next page) is no page view: the tracker sees the same URL (decision 3)

## C · Keep the login token out
The mail link is `/fr/login/verify?token=…`. Without protection the tracker sends the token **twice**:
1. as the `url` of that page view
2. as the `referrer` of the **next** page (the tracker remembers the previous URL)

Skipping the verify page alone would leave leak 2 open. `data-exclude-search` cuts everything after `?` from both
(read on 2026-12-02 in the tracker our Umami serves, and in the 3.5.0 source: `normalize()`). Tokens are single use and
valid 15 minutes, but they don't belong in another database.

## D · Count every click

One helper, `src/lib/analytics.ts`, is the only code that talks to Umami:

```ts
/** Records an event. Does nothing without the tracker (dev, ad blocker): the site must work the same. */
export function track(name: string, data?: Record<string, string | number | boolean>) {
  window.umami?.track(name, data);
}
```

`window.umami` is unknown to TypeScript: declare it in `src/types/umami.d.ts`.

One listener, `src/components/click-analytics.tsx` (Client Component, rendered once in the layout), so a Server
Component like `EventCard` only needs an attribute. Its logic is `trackClick(target)` in `analytics.ts`, a plain function:
the tests run without a browser.

```tsx
useEffect(() => {
  function onClick(e: MouseEvent) {
    trackClick(e.target as Element);
  }
  document.addEventListener("click", onClick, true); // true = before React's own click handlers
  return () => document.removeEventListener("click", onClick, true);
}, []);
```

```tsx
<a href={event.url} target="_blank" data-track="event-link" data-track-event={event.id} data-track-venue={…}>
```

```ts
// src/lib/analytics.ts
export function trackClick(target: Element) {
  const el = target.closest<HTMLElement>("[data-track]");
  if (!el) return;
  const { track: name, ...rest } = el.dataset; // data-track-venue="ab" → dataset.trackVenue
  const data = Object.entries(rest).flatMap(([key, value]) =>
    key.startsWith("track") && value ? [[key[5].toLowerCase() + key.slice(6), value]] : [],
  );
  track(name!, Object.fromEntries(data));
}
```

It only listens, it never blocks the click, so `<Link>` navigation keeps working.

`venue` is the venue's code, as in the `filter` event: `venueCode(event.id)` (`src/lib/events/venue-code.ts`), the part
of the id before the first `:`. `place` is `card` or `preview` (the details, and their `details-image` /
`details-link` places, were removed on 2026-12-16).

**How** below: *attribute* = `data-track` on the element; *call* = `track()` in the existing handler.

| event | where | data | how |
|---|---|---|---|
| `preview` | `artist-preview.tsx`: the card's ▶ Preview button (task 035, was `play`); `event-card-opener.tsx`: a tap on the card (was `event-open` until the details were removed, 2026-12-16) | event, venue (button), place `card` (tap) | attribute, call (a tap in the button line must not count) |
| `preview-source`, `preview-clip`, `apple-music-link`, `youtube-link`, `preview-close` | `artist-preview.tsx`: the preview (task 035); `youtube-link` also `music-links.tsx`: the YouTube logo in the preview's card (source `card`, 2026-12-16) | source (`preview-source`, `youtube-link`) | call, attribute |
| `preview-swipe` | `artist-preview.tsx`: a left / right swipe in the preview on a phone that moves to another event or page (feature 002) | direction (`prev` / `next`) | call |
| `event-link` | `event-card.tsx` (list and preview) | event, venue, place, sold-out (when every date is) | attribute |
| `interested`, `seen` | `mark-buttons.tsx` | event, on, loggedIn | call |
| `like-artist`, `dislike-artist` | `mark-buttons.tsx` | artist, on, loggedIn | call |
| `previous`, `next` | `pagination.tsx` | – | attribute |
| `mark-page-seen` | `mark-page-seen-button.tsx`: the answer to "Mark all as seen / not seen" | to: seen / notSeen, answer: yes / cancel | call |
| `language` | `language-switcher.tsx` | from, to | call |
| `home` | `site-header.tsx` | – | attribute |
| `login-open`, `profile-open` | `login-button.tsx`, `account-button.tsx` | – | attribute |
| `theme` | `theme-button.tsx` | to (light, dark) | call |
| `login-send`, `login-other-email` | `login-form.tsx` | – (never the e-mail) | call, attribute |
| `login-confirm`, `login-new-link` | `verify-form.tsx` | – (never the token) | attribute |
| `logout` | `logout-button.tsx` | – | attribute |
| `connect-ai`, `footer-linkedin`, `footer-supertoaster` | `site-footer.tsx` | – | attribute |
| `feedback-link` | `site-footer.tsx`: "Suggest something" (feature 003, renamed by feature 008) | – | attribute |
| `feedback-type`, `feedback-submit`, `feedback-sent`, `feedback-again` | `feedback/feedback-form.tsx`: a choice button tapped ("a venue", "a bug fix", "something else", feature 008), Send, message stored, "Send another message" (feature 003) | type (`venue`, `bug`, `other`; not `feedback-again`); never the e-mail, venue or message | call, attribute (`feedback-again`) |
| `connect-ai-copy` | `copy-button.tsx`: "Copy" next to the address on "Connect your AI" (was `copy` before feature 005) | – | attribute |
| `connect-ai-profile` | `connect-ai/page.tsx`: the link to the settings' Connect to AI tab, under "Disconnect" (feature 005) | – | attribute |
| `ai-app-allow`, `ai-app-cancel` | `connect-ai/allow/allow-buttons.tsx`: the answer to "Connect Claude to bel-events?" (feature 005) | – (never the app's name) | call |
| `ai-app-disconnect` | `profile/connected-apps.tsx`: "Disconnect" on a connected AI app (feature 005) | – (never the app's name) | attribute |
| `ai-app-disconnect-confirm` | `profile/connected-apps.tsx`: the answer to "Disconnect Claude?" (feature 005) | answer: yes / cancel | call |
| `settings-tab` | `profile/settings-tabs.tsx`: a tab of Settings (Profile, Your artists, Connect to AI; feature 008) | to: `profile`, `artists`, `ai` | attribute |
| `connect-ai-link` | `profile/ai/page.tsx`: "How to connect your AI →" in the settings' Connect to AI tab (feature 008) | place: `settings` | attribute |
| `error-retry` | `events/error.tsx` | – | attribute |
| `your-artists-list`, `your-artists-add`, `your-artists-remove`, `your-artists-events` | `profile/your-artists.tsx`: Liked / Disliked, Add, × on an artist, "See their events" (feature 004) | list: `like` / `dislike`, added: how many (`your-artists-add`); never a name | call, attribute (`your-artists-events`) |
| `your-artists-clear` | `profile/clear-artists.tsx`: the answer to "Clear all" (feature 004) | list: `like` / `dislike`, answer: yes / cancel | call |
| `your-artists-move` | `profile/move-artists.tsx`: the answer to "Move these artists to this list?" (feature 004) | list: the one pasted in, `like` / `dislike`, count: how many artists, answer: yes / no / cancel (Escape); never a name | call |
| `your-artists-profile` | `events/page.tsx`: the link to the profile when the liked / disliked list is empty (feature 004) | – | attribute |
| `filter`, `search`, `search-clear`, `filters-reset` | `event-filters.tsx` | part E | call, attribute |
| `tag-link` | `event-card-opener.tsx` (`TagLink`): a tag on a card, in the list or the preview (2026-12-16) | tag | attribute |
| `spotify-link` | `event-card.tsx`: the Spotify logo in the preview (2026-12-16) | place (`card`) | attribute |
| `filters-open`, `filters-show-results`, `filters-close` | `event-filters.tsx`: the phone's "Filters" button and its panel's "Show results" and × (feature 002) | active (`filters-open`: the number of filters on) | attribute |

Task 035 replaced the ▶ Play button with ▶ Preview: the `play` event became `preview` (same data).

## E · Count filters and searches
Every filter change goes through `apply()` in `event-filters.tsx`: the one place to send it. A small pure function says
what changed (easy to test):

```ts
// src/lib/events/changed-filters.ts
export function changedFilters(before: FilterValues, after: FilterValues) {
  return (Object.keys(after) as (keyof FilterValues)[])
    .map((key) => ({ key, from: before[key].trim(), to: after[key].trim() }))
    .filter(({ from, to }) => from !== to)
    .filter(({ key, to }) => key !== "q" || to) // an emptied search is not a search
    .map(({ key, to }) => ({ name: key === "q" ? "search" : "filter", data: { [key]: to || "all" } }));
}

// in apply(): `applied` (a ref) = the filters last applied, or those of the URL after Back / Forward
for (const { name, data } of changedFilters(applied.current, next)) track(name, data);
applyUntracked(next); // what apply() did before: setValues + router.push()
```

- compared with `applied`, not `values` (`values.q` already holds the new text) and not `current` (it only follows when
  the new list arrives: a second quick change would send the first one again)
- a filter set back to "all" sends `all`; per page is sent too (decision 8)
- **Reset** calls `applyUntracked()` directly: one `filters-reset`, not one `filter` event per cleared filter
- the search is sent when it is applied (1 second after the last key, or Enter): a pause in the middle of a word also
  sends the partial word ("jaz", then "jazz")

| event | data |
|---|---|
| `search` | `q` |
| `filter` | `category`, `venue`, `when`, `show`, `sort` (`for-you` / `date`, feature 004), `tag` or `perPage` (one per event) |

## F · Tests and checks
- ✅ `changed-filters.test.ts`: one change, several changes, a filter back to "all", per page, an emptied search (nothing)
- ✅ test of the click listener (`trackClick`): attribute → `track()` with its data, no attribute → nothing, no `window.umami` → no error
- ✅ every row of part D's table except `error-retry` is checked once in the browser, and `<Link>` navigation stays client-side (production
  build on the Mac, headless Chromium, the real `script.js`, requests to Umami intercepted: nothing was recorded)
- 🔲 `error-retry` in the browser: with the database down, the footer fails outside `events/error.tsx`, so the whole page
  is Next.js' own error page and the button never shows (existed before this task)
- ✅ same check, login with a mail link: no token, no e-mail and no `?` in any `url` or `referrer`
- ✅ `env.test.ts`: `env.umami` is undefined when one variable is missing, filled when both are set
- ✅ `npm test`, `npm run lint`, `npm run typecheck`, `npm run build` pass
- ✅ dev without the variables: no Umami `<script>` in the page
- 🔲 prod: a visit, an opened event and a click on an event link, a filter and a search show up in Umami
- 🔲 prod: log in with a mail link, and look at the requests to Umami (DevTools → Network) on the verify page **and the
  next page**: no `token` in `url` or `referrer`
- 🔲 prod: the visitor's country is right (Umami gets the real IP through Coolify's proxy, not the proxy's own)

# Known limits
- ad blockers block many analytics scripts: the numbers are lower than reality. Serving the tracker through our own
  domain would help, left out to keep this task simple
- a middle-click (open in a new tab) and a click before the tracker has loaded are not counted
- a "yes" that fails and is tapped again counts as two answers; a search of more than 100 characters can be sent twice
- when Umami is down, the site keeps working: the tracker ignores failed requests

# Sources
- [Umami tracker source, v3.5.0](https://github.com/umami-software/umami/blob/v3.5.0/src/tracker/index.ts)
- [Umami tracker configuration](https://docs.umami.is/docs/tracker-configuration)
- [Coolify's Umami template](https://github.com/coollabsio/coolify/blob/v4.x/templates/compose/umami.yaml)
- Next.js: `01-app/02-guides/environment-variables.md` (runtime variables), `script.md`
