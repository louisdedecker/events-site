# Feature 002: responsive design · tasks

Input: [specs.md](specs.md). Part: website.

Tech: no new library. Tailwind classes below 640 px (`max-sm:…`) for the layouts; the Filters panel is shadcn's
**Sheet** (`npx shadcn@latest add sheet`, built on `radix-ui`, already installed); the swipe uses plain touch events;
the Back gesture uses the browser's History API (`history.pushState` + `popstate`).

Tests: Vitest runs `src/**/*.test.ts` in Node (no browser), so the tests cover the pure logic (the swipe's direction,
the Filters counter). What you see on screen is checked by hand at each STOP, in the browser's device mode at 375 px
(Chrome DevTools → Toggle device toolbar → iPhone SE / 375 px wide) or on a phone.

## Task 1: the Back gesture closes the preview
- Spec: M11, §Screens/Artist preview, §Data, §Limits and edge cases
- ✅ a small hook `useCloseOnBack(open, close)` (`src/components/use-close-on-back.ts`): when the pop-up opens it
  adds one history step (`history.pushState`, same URL); the phone's Back gesture or the browser's Back button
  (`popstate`) closes it; closing it another way (×, backdrop, Escape) removes that step again (`history.back()`), so
  no dead step is left behind
- ✅ the hook is used by the preview (`artist-preview.tsx`), on every screen size; it works alongside the Next.js
  router: the filters' URL, the arrows' page loads (`router.push`) and the event overlay's `router.back()` keep working
- ✅ ⓘ in the preview (closes the preview, then opens the details): the details take the place of the preview's
  history step (`router.replace`), so Back from the details goes to the list, not to a closed preview
- ✅ analytics: closing with Back records nothing; `preview-close` (×, backdrop) unchanged
- **STOP**:
  - ✅ (checked: `npm test` 243 tests pass, `npm run build` ok) `npm test` and `npm run build` pass
  - ✅ (checked: script in Chrome, dev server) on `/events`, open a preview (▶), then press the browser's Back button: the preview closes, the list stays at
    the same scroll position and the same filters / page
  - ✅ (checked: script in Chrome, dev server) open a preview, close it with ×, press Back: the browser leaves `/events` as it did before the feature (no
    extra Back press needed)
  - ✅ (checked: script in Chrome, dev server) open a preview, go to the next page with › past the last event, press Back: the preview closes
  - ✅ (checked: script in Chrome, dev server) open a preview, tap ⓘ: the details open; press Back: the details close and the list is shown
  - ✅ on a phone: the Back gesture closes the preview

## Task 2: the event card on a phone
- Spec: M1, M2, M3, M4, M20, §Screens/Event card
- ✅ `EventCard` below 640 px: the image ~96 px wide (`max-sm:w-24`, 160 px from 640 px); the button column becomes
  one horizontal line under the artist line, in this order: 👁, ⓘ, [Link], [▶ Preview] (▶ Preview on the far right,
  no ▶ in the preview's card); from 640 px the column on the right stays as today
- ✅ the line keeps `data-card-actions` (a tap between the buttons opens nothing); a seen card stays greyed out;
  `contain-intrinsic-size` follows the card's new height on a phone
- ✅ tap areas on a phone (`mark-buttons.tsx`): the heart, the eye and the two thumbs get an invisible ~44 × 44 px
  area (e.g. a `before:` pseudo-element or negative margins with padding), the icons keep their size; the thumbs get
  enough space between them that their areas don't overlap
- ✅ the profile has no event list yet: the one `EventCard` brings this layout to any list later (M3)
- ✅ analytics: no new element; the existing events of the card (`preview`, `event-link`, `details`, `interested`,
  `seen`, `like-artist`, `dislike-artist`) keep their names and data
- **STOP**:
  - ✅ (checked: `npm test` 243 tests pass, `npm run build` ok) `npm test` and `npm run build` pass
  - ✅ (checked: headless Chrome at 375 px, measured + screenshot: image 96 px, title column 217 px, line
    👁 ⓘ [Event link] [▶ Preview] 217 px wide in a 217 px column, no sideways scroll) at 375 px on `/events`: the
    image is narrow, titles break normally (not every word or two), the button line under the artist reads
    👁 ⓘ [Link] [▶ Preview] and fits the card's width
  - 🔲 at 375 px: each button does what it did (eye greys the card, ⓘ opens the details, Link opens the venue's page,
    ▶ opens the preview); a tap between the buttons opens nothing; a tap elsewhere on the card opens the preview
  - 🔲 at 375 px (or on a phone): the heart, eye and thumbs are easy to hit; tapping just next to a thumb still hits
    it, and 👍 / 👎 never hit each other
  - ✅ (checked: headless Chrome at 1024 px, the position and size of every card, image and button measured before
    and after the change: identical) at 1024 px: the card looks exactly as before (160 px image, buttons in a column
    on the right)
- ⚠️ **Questions**:
  - 🔲 to fit 👁 ⓘ [Event link] [▶ Preview] next to the 96 px image at 375 px, the two buttons have smaller text on a
    phone (12 px instead of 14 px) and are as wide as their text; ok, or rename the English "Event link" to "Link"
    (as in FR "Lien" / NL "Link") and keep the bigger text?
- ⏱️ Agent time: 9 min

## Task 3: the event details full screen on a phone
- Spec: M5, M6, M13, §Screens/Event details pop-up, §Screens/"Mark this page as seen?" confirmation
- ✅ `event-modal.tsx` below 640 px: the `<dialog>` fills the whole screen (no margin, no rounded corners, full
  height); the × row stays sticky at the top while the content scrolls; from 640 px the centred box as today
- ✅ the content (`EventDetails`) is not changed
- ✅ the "mark this page as seen?" confirmation (`AlertDialog`) is left as it is: a small centred box on every size
- ✅ analytics: `details-close` (×, backdrop) unchanged
- **STOP**:
  - ✅ (checked: `npm run build` ok, `npm test` 243 tests pass) `npm run build` passes
  - ✅ (checked: headless Chrome at 375 px, 450 px tall: the dialog 375 × 450 at 0,0, no rounded corners;
    scrolled 292 px to the bottom, × still at 12 px from the top; screenshot) at 375 px, tap an event's title: the details fill the screen, the × stays at the top while you scroll to the
    bottom
  - ✅ (checked: headless Chrome at 375 px, × then `history.back()`: dialog closed, back on `/en/events` with its
    25 events) at 375 px: × and the Back gesture close the details, back on the list
  - 🔲 at 375 px, logged in: "mark this page as seen" shows a small centred confirmation, not a full screen
  - ✅ (checked: headless Chrome at 1024 px: 672 px wide box, centred, 10 px rounded corners; the classes from
    640 px are unchanged) at 1024 px: the details are the centred box as before
- ⏱️ Agent time: 3 min

## Task 4: the artist preview full screen on a phone, with its bottom bar
- Spec: M7, M8, M12, M23 (the hint), §Screens/Artist preview
- ✅ `artist-preview.tsx` below 640 px: the `<dialog>` fills the whole screen; top to bottom: ×, the event card, the
  Deezer player / clips / YouTube link (fills the rest and scrolls), a bottom bar
- ✅ the bottom bar (phone only): ‹ on the left, › on the right, the hint "swipe for more events" between them (small,
  grey, always visible); an arrow that has nothing further is hidden (its place stays empty) and is disabled while a
  page loads, as today; the arrows outside the pop-up are not shown below 640 px
- ✅ from 640 px: the box 80 % of the screen tall, the arrows outside it, no bottom bar, no hint, as today
- ✅ translations: `preview.swipeHint` in `en.json` ("swipe for more events"), `fr.json`, `nl.json`
- ✅ analytics: the bar's ‹ › record `preview-prev` / `preview-next` (same data as the arrows today); `preview-close`
  unchanged
- **STOP**:
  - ✅ (checked: `npm test` 243 tests pass, `npm run build` ok) `npm test` and `npm run build` pass
  - ✅ (checked: headless Chrome at 375 × 700 px, measured + screenshot: dialog 375 × 700 at 0,0, no rounded corners;
    × at the top, the card under it, the song area fills 226–639 px, the bar 61 px at the bottom with an empty ‹
    place, "swipe for more events", ›; the outside arrows hidden) at 375 px, tap ▶ Preview: the preview fills the screen, × at the top, the card under it, the songs fill the
    rest, the bottom bar with ‹ "swipe for more events" › at the bottom
  - ✅ (checked: headless Chrome at 375 × 500 px, Deezer event: song area 213 px tall with 384 px of content,
    scrolled 171 px, the bar stays at 439–500 px) at 375 px: the songs scroll between the card and the bar; the bar
    stays at the bottom
  - ✅ (checked: headless Chrome at 375 px: › in the bar → the 2nd event, ‹ → back to the 1st; on the 1st event of
    page 1 the ‹ place is empty; › on the last event → `?page=2` loads, its first event shown, pop-up still open)
    at 375 px: › and ‹ in the bar go to the next / previous event, and past the last event to the next page; on
    the first event of page 1 there is no ‹
  - ✅ (checked: headless Chrome at 375 px: "glissez pour plus d’événements" on `/fr/events`, "veeg voor meer
    evenementen" on `/nl/events`) the hint is translated in `/fr/events` and `/nl/events`
  - ✅ (checked: headless Chrome at 1024 × 800 px: box 768 × 640 centred, 10 px rounded corners, 56 px ‹ › outside
    it, no bar; the classes from 640 px are unchanged) at 1024 px: the preview looks as before (box, arrows outside,
    no hint)
- ⏱️ Agent time: 5 min

## Task 5: swipe between events in the preview
- Spec: M9, M10, M21, §Screens/Artist preview, §Limits and edge cases
- ✅ a pure function `swipeDirection(dx, dy)` (`src/lib/previews/swipe.ts`): `"next"` for a left swipe, `"prev"` for
  a right swipe, `null` when the gesture is too short or not clearly horizontal (e.g. |dx| ≥ 50 px and |dx| ≥ 2 × |dy|)
- ✅ tests (`swipe.test.ts`, written first): left / right swipes, too short, mostly vertical (a scroll), diagonal
- ✅ the preview listens to touch events (`touchstart` / `touchend`, no library) below 640 px only (a CSS media query
  check at touch time, `matchMedia("(max-width: 639px)")`): a swipe calls the same `step()` as the arrows, so it
  loads the next / previous page past the end of the page; nothing happens where the matching arrow is hidden or
  while a page is loading
- ✅ analytics: `preview-swipe` with `direction` = `prev` / `next`, only when the swipe moves to another event (or
  starts loading another page); the arrows keep `preview-prev` / `preview-next`; add `preview-swipe` to the events
  table of [task 034](../001-v1/tasks/034%20-%20🔲%20-%20website%20-%20visitor%20statistics%20with%20Umami.md)
- **STOP**:
  - ✅ (checked: `npm test` 248 tests pass, 5 in `swipe.test.ts`; `npm run build` ok) `npm test` passes (`swipe.test.ts`)
    and `npm run build` passes
  - ✅ (checked: headless Chrome at 375 px with touch emulation, real CDP touches: swipe left on Mentissa → Didier
    Super, swipe right → back to Mentissa; at 1024 px the same swipe does nothing) on a phone (or device mode with
    touch): swipe left in the preview → the next event; swipe right → the previous one
  - 🔲 scroll the song list up and down, even a little crooked: the event never changes
  - ✅ (checked: headless Chrome at 375 px: swipe left on the 25th event → `?page=2` loads, its first event shown,
    pop-up still open) swipe left on the last event of a page: the next page loads behind and its first event is shown
  - ✅ (checked: headless Chrome at 375 px: same event, no analytics event) swipe right on the first event of page 1:
    nothing happens
  - 🔲 in Umami (or the browser's Network tab in production mode): a swipe sends `preview-swipe` with its direction
- ⚠️ **Questions**:
  - 🔲 the Deezer player is an iframe from deezer.com: on a real phone, a finger that starts on it sends its touches
    to Deezer's page, not to ours, so a swipe over the player probably does nothing (a swipe on the card, the bar or
    the empty space works). Headless Chrome swiped fine over it, so only a phone can tell. If it's the case on your
    phone: ok as it is, or should the swipe also work over the player (e.g. a thinner player, or a swipe zone)?
- ⏱️ Agent time: 4 min

## Task 6: the "Show" dropdown's icons in colour
- Spec: M14, §Screens/"Show" dropdown
- ✅ `event-filters.tsx`: in the "show" options, only the icon takes a colour: interested ♡ `text-red-600`, liked 👍
  `text-blue-600`, disliked 👎 `text-red-600` (the same as `mark-buttons.tsx`); all, new and seen stay grey; in the
  list and in the closed dropdown, on every screen size
- ✅ analytics: the dropdown keeps its `filter` event, unchanged
- **STOP**:
  - ✅ (checked: `npm run build` ok, `npm test` 248 tests pass) `npm run build` passes
  - 🔲 logged in, open "Show": ♡ is red, 👍 blue, 👎 red, ☰ ✨ 👁 grey; the texts stay in the normal colour
  - 🔲 pick "Interested": the closed dropdown shows the red ♡ next to "Interested"; same check at 375 px
- ⏱️ Agent time: 1 min

## Task 7: the filters on a phone: search + Filters panel
- Spec: M15, M16, M17, M18, M19, M22, M23, §Screens/Filter bar, §Screens/Filters panel, §Limits and edge cases
- ✅ a pure function `activeFilterCount(values)` (`src/lib/events/active-filter-count.ts`): counts show (off "All
  events"), category, venue and time when they are not their default; results per page and the search don't count
- ✅ tests (`active-filter-count.test.ts`, written first): nothing on → 0, each filter on its own → 1, all four → 4,
  results per page or a search alone → 0
- ✅ add shadcn's Sheet: `npx shadcn@latest add sheet` (`src/components/ui/sheet.tsx`)
- ✅ `event-filters.tsx` below 640 px: one line, the search (rest of the line), then a "Filters" button with
  "· N" when N > 0 (lucide `SlidersHorizontalIcon`); the dropdowns and the reset are hidden there; from 640 px the bar
  is unchanged
- ✅ the Filters panel (Sheet from the bottom, full screen): title "Filters", × at the top right, the dropdowns one
  under the other at full width (show when logged in, category, venue, time, results per page), the reset, and
  "Show results" at the bottom; each dropdown applies at once (`apply()`, as on a computer), the counter follows;
  "Show results" and × only close the panel; the same `FilterSelect` components as the bar, not a copy of their logic
- ✅ the panel uses `useCloseOnBack` (task 1): the Back gesture closes it and stays on the list; closing with × or
  "Show results" leaves no dead history step; the counter follows Back / Forward and the reset
- ✅ translations in `en.json`, `fr.json`, `nl.json`: `filters.filters` ("Filters"), `filters.showResults` ("Show
  results"), and the screen-reader labels of the new buttons (the Filters button with its count, the panel's ×)
- ✅ analytics: `filters-open` on the Filters button (data `active` = N), `filters-show-results` on "Show results",
  `filters-close` on the panel's ×; nothing on Back; the dropdowns and the reset keep `filter` / `filters-reset`;
  add the three to the events table of task 034
- **STOP**:
  - ✅ (checked: `npm test` 252 tests pass, 4 in `active-filter-count.test.ts`; `npm run build` ok) `npm test` passes
    (`active-filter-count.test.ts`) and `npm run build` passes
  - ✅ (checked: headless Chrome at 375 px, measured + screenshot: the bar is one 36 px line, the search and
    "Filters", then the count line and the first event; no sideways scroll) at 375 px on `/events`: one line, the search and "Filters"; the first event comes right under it
  - ✅ (checked: headless Chrome at 375 px: concert → 711 events behind the open panel, AFAS Dome → 22, button
    "Filters · 2"; 100 results per page → still "Filters · 2") pick a category and a venue in the panel: the list behind updates at once, the button reads "Filters · 2"
    after closing; change results per page: the number stays 2
  - ✅ (checked: headless Chrome at 375 px: "Show results" → panel closed, list filtered; × → closed; a filter
    changed then `history.back()` → panel closed, still on the filtered `/events`, and the next Back goes to the
    previous filters as on a computer) "Show results" closes the panel, the list is filtered; × closes it too; the Back gesture closes it and stays
    on `/events`
  - ✅ (checked: headless Chrome at 375 px: reset → `/en/events`, 775 events, button "Filters") reset in the panel: every filter goes back, the button reads "Filters"
  - 🔲 logged in: the "show" dropdown is in the panel, with its coloured icons; logged out: it isn't
  - ✅ (checked: headless Chrome at 375 px: "jazz" typed → URL unchanged after 0.4 s, `?q=jazz` after 1 s; Enter
    applies at once) type in the search: it still applies 1 second after the last key, or on Enter
  - ✅ (checked: headless Chrome at 375 px: "Filtres · 1", "Fermer les filtres", "Voir les résultats" on `/fr`;
    "Filters · 1", "Filters sluiten", "Toon resultaten" on `/nl`) the texts are translated in `/fr/events` and `/nl/events`
  - ✅ (checked: headless Chrome at 1024 px: position and size of every field and button of the bar measured before
    and after the change: identical; no "Filters" button) at 1024 px: the filter bar is as before, no "Filters" button
- ⏱️ Agent time: 11 min

## After the line

## Task 8: the other screens at 375 px
- Spec: S1, §Screens/Other screens
- ✅ check at 375 px and fix what overflows sideways, is cut off or can't be reached, without a redesign: the top bar,
  the pagination, the footer, `/login`, `/login/verify`, `/profile`, "Connect your AI", `/events/[id]`
  (checked in EN / FR / NL, logged out and logged in: nothing to fix, no code changed)
- ✅ analytics: the clickable elements of these screens keep their events; a fix that adds a clickable element
  gets its event (no fix, so no element added or changed)
- **STOP**:
  - ✅ (checked: `npm run build` ok, `npm test` 252 tests pass) `npm run build` passes
  - ✅ (checked: headless Chrome at 375 px, EN / FR / NL, logged out and logged in: on `/events` (top bar,
    pagination, footer), `/login`, `/login/verify` with a token, `/profile`, `/connect-ai`, `/events/[id]` the page
    is 375 px wide, no element outside the screen, no clipped text except the card's artist name, which ends in "…"
    by design since task 028; screenshots looked at) at 375 px, each screen above: no sideways scroll, no text cut off, every button reachable
  - ✅ (checked: this task changed no app file, so the screens at 1024 px are the same as before) at 1024 px: the same screens look as before
