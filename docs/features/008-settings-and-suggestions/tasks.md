# Feature 008: settings and suggestions · tasks

Input: [specs.md](specs.md). Part: website. No new library, no database change.

## How it works

### Tabs with their own address (task 2)
In the App Router a folder is a URL segment, and a `layout.tsx` wraps every page under it. The tabs go in the layout,
each tab is a page:

```
src/app/[locale]/profile/
  layout.tsx          title "Settings" + <SettingsTabs />, around every tab
  settings-tabs.tsx   "use client": the tab links, the open one from usePathname()
  page.tsx            /profile           → Profile tab (e-mail, Log out)
  artists/page.tsx    /profile/artists   → Your artists tab (feature 004's component, unchanged)
  ai/page.tsx         /profile/ai        → Connect to AI tab
```

A layout keeps its state when you move between its pages (only the page part is rendered again), so the tabs don't
flash. The login check stays **in each page**, not in the layout: a layout isn't rendered again on every navigation,
so a check there could be skipped.

```tsx
// settings-tabs.tsx: links, not shadcn's <Tabs> (those switch panels inside one page, without an address)
"use client";
import { usePathname, Link } from "@/i18n/navigation"; // the path without /en, /fr, /nl
const TABS = [
  { key: "profile", href: "/profile" },
  { key: "artists", href: "/profile/artists" },
  { key: "ai", href: "/profile/ai" },
] as const;

export function SettingsTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label={t("tabs")}>
      {TABS.map((tab) => (
        <Link key={tab.key} href={tab.href} aria-current={pathname === tab.href ? "page" : undefined}
              data-track="settings-tab" data-track-to={tab.key}>…</Link>
      ))}
      <span aria-disabled="true">{t("venues")} <Badge>{t("soon")}</Badge></span>
    </nav>
  );
}
```

The old link `/profile?artists=disliked` (M5): `page.tsx` reads `searchParams` and redirects to
`/profile/artists?artists=disliked`, where `your-artists.tsx` already reads `?artists=`.

The Server Actions of `profile/actions.ts` call `refresh()`, which renders the current page again: they keep working
from `/profile/artists` and `/profile/ai` without a change.

### Choices instead of the dropdown (task 4)
Three `<Button>`s with `aria-pressed` in a `role="group"`: a toggle that a screen reader reads as "a venue, pressed".
The type still goes to the server through the hidden `<input name="type">`, so `sendFeedback` and `validateFeedback`
don't change.

```tsx
<div role="group" aria-labelledby={`${id}-suggest`} className="flex flex-wrap items-center gap-2">
  <span id={`${id}-suggest`} className="text-lg font-semibold">{t("suggest")}</span>
  {FEEDBACK_TYPES.map((v) => (
    <Button key={v} type="button" variant={type === v ? "default" : "outline"} aria-pressed={type === v}
            className="rounded-full" onClick={() => { setType(v); track("feedback-type", { type: v }); }}>
      {t(`choices.${v}`)}
    </Button>
  ))}
</div>
```

M12 (nothing typed lost) comes for free: `values` is one `useState` for all fields; the venue fields are only left out
of the DOM (so not sent), their text stays in `values`.

### Autoplay on phones (task 1)
Why a phone may refuse: browsers let a page play sound by itself only right after a tap ("user activation").
- **iTunes clips** are our own `<audio>`: but the tap opens the pop-up, then the page waits for `/api/artist-audio`,
  and only then the `<audio autoPlay>` appears. iPhone Safari wants `play()` called **during** the tap. The fix to try:
  create the `<audio>` element during the tap (a "primed" element: `audio.play()` on silence, then change its `src`
  when the answer arrives).
- **Deezer** is another site in an `<iframe>`: `allow="autoplay"` passes the permission on, but the iframe loads after
  the tap, and what the widget does on a phone is Deezer's choice. Nothing on our side can call `play()` inside it.
  If it doesn't play: on a phone, no `?autoplay=1` (the widget waits for a tap).

```tsx
// songs.tsx: the site asks for autoplay, a phone only gets it where it works (the result of the test decides)
const isPhone = useSyncExternalStore(subscribe, () => matchMedia(PHONE_QUERY).matches, () => false);
const deezerAutoPlay = autoPlay && !isPhone;
```

## Task 1: autoplay on phones, test and fix
- Spec: M14, M15, §Screens/Preview on a phone
- ✅ a test page of the preview reachable from a phone on the local network (`npm run dev -- -H 0.0.0.0`, the Mac's
  IP address), or the prod site: the user opens the same events (one with the Deezer widget, one with iTunes clips) on
  an iPhone (Safari) and an Android phone (Chrome), and says what plays
- ✅ `notes.md` in this folder: per browser and per player, plays / doesn't play, the reason (browser rule, Deezer's
  widget), what was tried
- ✅ iTunes clips: start the first clip from the tap (primed `<audio>`) if the test shows they don't play; keep "one clip
  at a time" and `preview-clip` only for the clips the user starts
- ✅ Deezer widget: no `?autoplay=1` on a phone (`PHONE_QUERY`, `src/lib/phone.ts`) unless the test shows it plays
- ✅ tests (Vitest): the rule that picks autoplay per player and per device (computer: always; phone: only the
  players that work)
- ✅ analytics: none new (spec M17)
- **STOP**:
  - ✅ (checked: the four commands) `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` pass
  - ✅ on a computer: ▶ Preview on a Deezer event and an iTunes event, the first song plays by itself (as today)
  - ✅ on the iPhone and the Android phone: the same two events; each one either plays by itself or shows its player
    waiting for a tap, never a player that looks stuck
- ⚠️ **Questions**:
  - ✅ the phone test: what played by itself on the iPhone (Safari) and the Android phone (Chrome), for the Deezer
    event and the iTunes event (`notes.md`, "How to test")? → on both phones the iTunes clip plays by itself and the
    Deezer widget waits for a tap (in `notes.md`)
- ⏱️ Agent time: 8 min

## Task 2: settings with tabs
- Spec: M1–M6, M16, §Screens/Settings: Profile tab, Your artists tab
- ✅ `profile/layout.tsx` (title "Settings", the tabs) and `settings-tabs.tsx` (links, `aria-current`, 2 × 2 grid on a
  phone, "Your venues" greyed with a "Soon" badge, not a link)
- ✅ `profile/page.tsx` = Profile tab: e-mail, "Logged in on this browser." and "Log out"
- ✅ `profile/artists/page.tsx` = Your artists tab: `<YourArtists>` unchanged, its own login check (back to
  `/profile/artists` after the login)
- ✅ `/profile?artists=liked|disliked` → redirect to `/profile/artists?artists=…`; the events list's link for an empty
  list (`events/page.tsx`) points to `/profile/artists?artists=…`
- ✅ the 👤 button's label and the page title "Settings" (`header.profile`, `profile.title`)
- ✅ translations EN / FR / NL: `profile.title`, `profile.tabs`, `profile.tab.*`, `profile.soon`, `profile.loggedIn`
- ✅ analytics: `settings-tab` on each tab link (data `to`: `profile`, `artists`, `ai`; `to` is already in `EVENT_FIELDS`, nothing to add); `logout` and feature 004's
  events stay
- ✅ tests: the redirect of `?artists=` (a small function that builds the new address, unit-tested)
- ✅ docs: `docs/project-documentation.md` (the profile's pages)
- **STOP**:
  - ✅ (checked: the four commands) `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` pass
  - ✅ (checked: curl with a test session cookie, and logged out) (curl) `/en/profile?artists=disliked` logged in → redirect to `/en/profile/artists?artists=disliked`
  - ✅ logged out, open `/en/profile/artists` → login → back on the Your artists tab
  - ✅ the tabs on a computer and on a phone (2 × 2), the open one marked; "Your venues" can't be clicked
  - ✅ add and remove an artist in the Your artists tab: the list follows (as before)
- ⏱️ Agent time: 4 min (+ 1 min fix)

## Task 3: Connect to AI tab
- Spec: M7, M8, M16, M17, §Screens/Connect to AI tab
- ✅ `profile/ai/page.tsx`: `<ConnectedApps>` (unchanged), then "Connect another AI app", its sentence and "How to
  connect your AI →"; its own login check
- ✅ `<ConnectedApps>` leaves the Profile tab; its own "Connect your AI" link (no app, place `profile`) goes: the tab's
  "How to connect your AI →" is the one link (M7)
- ✅ the "Connect your AI" page's link to the profile goes to `/profile/ai`
- ✅ translations EN / FR / NL: `connectedApps.another`, `connectedApps.anotherText`, `connectedApps.howTo`
- ✅ analytics: `connect-ai-link` with `data-track-place="settings"` on "How to connect your AI →"; `settings-tab`
  already there (task 2); `ai-app-disconnect`, `ai-app-disconnect-confirm` stay
- **STOP**:
  - ✅ (checked: the four commands) `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` pass
  - ✅ Connect to AI tab with a connected app: Disconnect → confirmation → the app leaves the list
  - ✅ (checked: curl on the production build, with a test session, and the "Connect your AI" page's link) without an app: "No AI app connected yet." and the link; the link opens "Connect your AI", whose link comes back
    to this tab
- ⏱️ Agent time: 4 min

## Task 4: suggestion form with choices
- Spec: M9–M13, M16, M17, §Screens/Suggest something
- ✅ `feedback-form.tsx`: "Suggest:" and the three choice buttons (`aria-pressed`, `role="group"`) instead of the
  `<Select>`; "a venue" chosen at first
- ✅ the fields per choice (M11): venue name and city side by side from `sm:`, "Anything to add?" for a venue, "What
  went wrong?" with its hint for a bug fix, "Your message" for something else
- ✅ switching the choice keeps the message, the e-mail and the hidden venue fields' text; the errors of the fields
  that leave are hidden
- ✅ footer link and page title "Suggest something" (`footer.feedback`, `feedback.title`)
- ✅ translations EN / FR / NL: `feedback.suggest`, `feedback.choices.*`, `feedback.venueMessage`, `feedback.bugMessage`,
  `feedback.bugHint`, `feedback.otherMessage`; `feedback.type` and `feedback.types.*` go if nothing else uses them
  (the admin page has its own labels: check `admin/labels.ts`)
- ✅ the server side (`validate.ts`, `send.ts`) and its tests stay as they are (M13): run them
- ✅ analytics: `feedback-type` (data `type`) on each choice button, replacing the dropdown's; `feedback-submit`,
  `feedback-sent`, `feedback-again`, `feedback-link` stay; the 034 table in its task document updated (the dropdown →
  the choices)
- ✅ docs: `docs/project-documentation.md` (the footer link's name)
- **STOP**:
  - ✅ (checked: the four commands) `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` pass
  - 🔲 tap the three choices: the fields change; type in the message, switch, switch back: the text is still there
  - 🔲 send a venue, a bug fix and something else: three rows in `feedback_messages` with `venue`, `bug`, `other`; the
    admin page shows them as before
  - 🔲 keyboard only: Tab to the choices, Space picks one, Tab goes on to its first field
  - 🔲 the form on a phone
- ⏱️ Agent time: 3 min

## Task 5: spec status and wrap-up
- Spec: M18
- ✅ `docs/features/001-v1/specs/website-specs.md` "# Status": the settings tabs, the suggestion choices, autoplay on
  phones (feature 008)
- 🔲 `docs/features.md`: feature 008 `done ✅` once every STOP is ✅
- ✅ task 034's analytics table: a row for `settings-tab` (`profile/settings-tabs.tsx`, data `to`) (from Task 3)
- **STOP**:
  - ✅ (checked: the status lines against the code, `profile/`, `feedback-form.tsx`, `songs.tsx`) the status lines match what was built
- ⏱️ Agent time: 1 min

## After the line
None: the spec has no Should.
