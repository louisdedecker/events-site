# Feature 002: responsive design · specs

Input: [briefing.md](briefing.md). Part: website.

## Goal
- The site looks good and is easy to use on a phone (~375 px wide), for every visitor, logged in or not.
- Two limits:
  - **the pop-ups** (details, preview, swipe) look at the device: full screen and swipe only in a **phone's browser**, a
    touch screen that is small (narrower than 640 px, or at most 500 px tall when held sideways). A narrow window on a
    computer and a tablet keep the pop-ups as boxes
  - **the card, the filters and the tap areas** look at the width: the phone layout applies below 640 px on any device,
    because it is about the room available
- Computers and tablets 640 px and wider keep today's layout, except the "Show" dropdown's icon colours, the
  two thumbs that touch each other and the ▶ of the Preview button (12 px), which are the same on every screen size.
- The cards get their width back for the text, the pop-ups fill the screen, the filters stop taking 3–4 lines
  before the first event, and fingers can hit the small icons.

## Principles
- **Same components, adapted with CSS** (approach A of the briefing): the phone layout comes from classes: `phone:`
  (a phone's browser, defined in `globals.css`) for the pop-ups, `max-sm:` (below 640 px) for the rest. No second, phone-only version of a component, and no JavaScript to pick a layout by screen size (no
  flash on load). New JavaScript only for the swipe, the Back gesture of the preview and the Filters panel.
- **One `EventCard`** renders every event in every list (`/events`, the profile, the card at the top of the preview).
  The phone layout is part of that one card.
- **One `EventDetails`** for the details overlay and the event's own page. Its content doesn't change.
- Controls are **shadcn/ui** components, icons are **lucide**, the brand colour is `primary` (#0E7C78), never
  hard-coded.
- No new library without asking. The Filters panel is shadcn's Sheet, and the swipe uses plain touch events (both
  decided in the briefing).
- **Analytics**: everything clickable records an event (`data-track` or `track()`, kebab-case names). Never an e-mail,
  a user id or a token.
- **Three languages**: every new text exists in EN / FR / NL (`translations/*.json`).
- The behaviour on a computer doesn't change (except M14).

## Requirements

### Must

| # | Feature | Details |
|---|---|---|
| M1 | Card: button line on a phone | Below 640 px, the card's button column becomes one horizontal line under the image and the text, as wide as the card, in this order: 👁, ⓘ, [Link], [▶ Preview]. [▶ Preview] has the same size as on a computer (96 × 36 px), [Link] takes the rest of the line. |
| M2 | Card: narrower image on a phone | Below 640 px the image is ~96 px wide (160 px on a computer), so the text fits on a 375 px screen without titles breaking every word or two. |
| M3 | Card: everywhere | M1 and M2 apply wherever the card is shown: `/events`, the profile lists, the card at the top of the preview. |
| M4 | Card: computer unchanged | From 640 px the card keeps today's layout (160 px image, button column on the right). |
| M5 | Details: full screen on a phone | In a phone's browser the event details pop-up fills the whole screen. Its content is unchanged. Elsewhere, also in a narrow window on a computer, it stays today's centred box. |
| M6 | Details: × stays at the top | On a phone the details' × stays visible at the top while the content scrolls. |
| M7 | Preview: full screen on a phone | In a phone's browser the artist preview fills the whole screen. Top to bottom: ×, the event card and the Deezer player / songs (they scroll together, the card doesn't stay at the top), a bottom bar. × and the bottom bar stay in place. A window on a computer narrower than 640 px scrolls the same way, in its box. |
| M8 | Preview: bottom bar on a phone | The bottom bar holds ‹ on the left, › on the right and between them the hint "swipe for more events" (small grey text, always visible, translated). The ‹ › arrows don't sit outside the pop-up on a phone. A window on a computer narrower than 640 px has the bar too (no room for the arrows outside the box), without the hint. |
| M9 | Preview: swipe | On a phone, a left swipe shows the next event and a right swipe the previous one, doing exactly what › / ‹ do, including loading the next / previous page past the last / first event of the page. Where the matching arrow is hidden (nothing further), a swipe does nothing. |
| M10 | Preview: only horizontal swipes | A swipe counts only when it is clearly horizontal: scrolling the song list up or down never moves to another event. |
| M11 | Preview: Back closes it | The phone's Back gesture (or the browser's Back button) closes the preview and leaves the user on the list where they were. |
| M12 | Preview: computer unchanged | On a computer or a tablet the preview keeps today's box (80 % of the screen tall), the arrows outside it, no hint and no swipe. |
| M13 | Confirmation stays small | The "mark this page as seen?" confirmation stays a small centred box on every screen size. |
| M14 | "Show" icon colours | On every screen size, in the dropdown's list, the closed dropdown and the panel's "show" buttons (M17), the icon (not the text) takes the colour it has in the cards: interested ♡ red, liked 👍 blue, disliked 👎 red. All (☰), new (✨) and seen (👁) stay grey. |
| M15 | Filters on a phone: search + Filters button | Below 640 px the filter bar is one line: the search field (takes the rest of the line), then a "Filters" button. Category, venue, time, results per page, reset and the "show" choice (logged in) move into the Filters panel. On a computer the bar is unchanged. |
| M16 | Filters button counter | The button reads "Filters · N", where N = the number of filters that narrow the list and are off their default: show (default "All events"), category, venue, time. Results per page doesn't count. N = 0 → "Filters", without a number. |
| M17 | Filters panel | The button opens a full-screen panel (from the bottom) with the dropdowns and the reset, a × at the top right and a "Show results" button at the bottom. At the top of the panel the "show" options (logged in) are a row of buttons (icon + label, wrapping to a second line), the chosen one highlighted, not a dropdown. The dropdowns, their options, the "show" buttons and the reset are 44 px tall, with 20 px icons and 16 px text. |
| M18 | Filters panel: applies at once | In the panel, each dropdown applies its value at once, as on a computer: the list behind the panel updates. "Show results" only closes the panel. Closing it another way loses nothing. |
| M19 | Filters panel: closing | The panel closes with ×, with "Show results" or with the phone's Back gesture (which then stays on the list). |
| M20 | Larger tap areas | On a phone, the heart, the eye and the two thumbs get an invisible tap area of ~44 × 44 px. The icons keep their size. The two thumbs touch each other, on every screen size; on a phone their tap areas grow outwards, away from the other thumb, so they don't overlap. |
| M21 | Analytics: preview swipe | A swipe that moves to another event records `preview-swipe` with `direction` = `prev` / `next`. The arrows keep `preview-prev` / `preview-next`. |
| M22 | Analytics: Filters | `filters-open` (tap on "Filters", data `active` = N of M16), `filters-show-results` ("Show results"), `filters-close` (× of the panel). Closing with Back records nothing. The dropdowns, the "show" buttons and the reset in the panel keep their events (`filter`, `filters-reset`). |
| M24 | Seen card: only the image fades | A card marked seen grays out its image only (40 % opacity); the text and buttons stay readable. On every screen size. |
| M25 | Grey text readable in dark mode | The grey secondary text (date line, venue line, footer, details rows…) is lighter in dark mode (zinc-400 instead of zinc-500). |
| M26 | Sold out on the card | When every date of an event is sold out, its "Event link" button carries a small red dot on its top right corner; the link's tooltip and screen-reader label add "Sold out". Analytics: `event-link` gets `sold-out: true` on those cards. |
| M23 | Translations | Every new text ("swipe for more events", "Filters", "Show results", the labels of the new buttons for screen readers) exists in EN / FR / NL. |

### Should

| # | Feature | Details |
|---|---|---|
| S1 | The other screens at 375 px | The top bar, the pagination, the footer, the login / verify / profile pages, "Connect your AI" and the event's own page (`/events/[id]`) are usable at 375 px: nothing overflows sideways, no text is cut off, every button can be reached. Problems found are fixed in place, without a redesign. |

## Screens

### Event card (phone, below 640 px)

```
┌────────┬──────────────────────────────┐
│        │ Arctic Monkeys ♡             │
│ image  │ Fri 12 Mar 20:00 · Concert   │
│ ~96 px │ Forest National, Brussels    │
│        │ Arctic Monkeys 👍 👎          │
├────────┘                              │
│ 👁  ⓘ  [    Link    ] [  ▶ Preview  ] │
└───────────────────────────────────────┘
```

Computer (640 px and wider): unchanged, 160 px image, the buttons stacked in a column on the right.

#### Content
- Image (~96 px wide), title with the heart right after it, date · time · category, venue and city, the headliner (or
  first participant) with its thumbs, then the button line. Same texts as today.
- Seen events stay greyed out as today.

#### Actions
- **Card** (tap anywhere outside the buttons) → opens the preview, as today (M1)
- **Title** (tap) → opens the event details, as today
- **♡ heart** (tap, ~44 px area) → toggles "interested", as today (M20)
- **👍 / 👎 thumbs** (tap, ~44 px areas) → like / dislike the artist, as today (M20)
- **👁 eye** (tap, ~44 px area) → toggles "seen", as today (M1, M20)
- **ⓘ** (tap) → opens the event details; in the preview it closes the preview first, as today (M1)
- **[Link]** (tap) → the event's page on the venue's site, in a new tab, as today (M1)
- **[▶ Preview]** (tap) → opens the preview, as today (M1)
- A tap on the button line between or next to the buttons does nothing (as in today's button column).
- Analytics: the existing events of every element, unchanged.

#### States and messages
- Logged out: the heart, eye and thumbs are shown, and a tap goes to the login page, as today.
- No participants: no thumbs, as today.

### Event details pop-up (phone)

```
┌──────────────────────────────┐
│                            × │ ← stays at the top
│ [event details, unchanged]   │
│ …                            │ ← scrolls
└──────────────────────────────┘
```

#### Content
- The whole screen, no margin. The content is today's `EventDetails`, unchanged (M5).

#### Actions
- **×** (tap) → closes the details, as today (M6)
- **Back gesture** → closes the details, as today
- Everything inside the details (heart, eye, thumbs, links): unchanged

#### States and messages
- Unchanged.

### Artist preview (phone)

```
┌──────────────────────────────┐
│                            × │
│ [event card]                 │ ← scrolls with the songs
│ Deezer / songs …             │ ← scrolls
├──────────────────────────────┤
│  ‹  swipe for more events  › │
└──────────────────────────────┘
```

Computer: unchanged (box 80 % of the screen tall, ‹ › outside it, no hint, no swipe).

#### Content
- × at the top right, the event's card (M1 layout), the player or the clips or the YouTube link (they fill
  the rest of the screen; the card scrolls with them), the bottom bar (M7, M8).
- Bottom bar: ‹ on the left, the hint "swipe for more events" in the middle (small, grey), › on the right.

#### Actions
- **×** (tap) → closes the preview, the music stops (`preview-close`, as today)
- **‹** (tap) → previous event, or the previous page past the first event (`preview-prev`, as today)
- **›** (tap) → next event, or the next page past the last event (`preview-next`, as today)
- **Swipe left** → as › (M9, `preview-swipe` with `direction: next`, M21)
- **Swipe right** → as ‹ (M9, `preview-swipe` with `direction: prev`, M21)
- **Vertical scroll** → scrolls the card and the songs together, never changes the event (M7, M10). Another event starts
  at the top
- **Back gesture** → closes the preview, back on the list where it was (M11)
- **The card's buttons** (heart, eye, thumbs, ⓘ, Link) → as in the list, synced with it, as today
- **Player / clips / "Listen on Apple Music" / "More on YouTube"** → as today, with their events

#### States and messages
- Loading the songs: "Loading previews…", as today. Error: "The previews couldn't be loaded.", as today.
- Loading another page (after › / ‹ or a swipe past the end of the page): the arrows are disabled as today, and a
  swipe does nothing until the page has arrived.
- First event of page 1: no ‹, a right swipe does nothing. Last event of the last page: no ›, a left swipe does
  nothing (M9). The hint stays.
- Hint text: "swipe for more events" (FR / NL with the build).

### "Mark this page as seen?" confirmation

#### Content
- Unchanged: a small centred box on every screen size (M13).

#### Actions
- **Yes / Cancel**: unchanged, with their events.

#### States and messages
- Unchanged.

### Filter bar (phone)

```
[🔍 Search…            ] [⚙ Filters · 2]
──────────────────────────────────────
first event…
```

Computer: unchanged (line 1: show, category, venue, time; line 2: search, results per page, reset).

#### Content
- The search field (as today, with its own × when it has text) and the "Filters" button with its counter (M15, M16).

#### Actions
- **Search** (type) → applies 1 second after the last key, or at once on Enter, as today (`filter`)
- **× in the search** (tap) → clears the search, as today (`search-clear`)
- **Filters · N** (tap) → opens the Filters panel (M17, `filters-open` with `active` = N, M22)

#### States and messages
- No filter on: "Filters" without a number. With filters on: "Filters · 2".

### Filters panel (phone)

```
┌──────────────────────────────┐
│ Filters                    × │
│                              │
│ (☰ All events) (✨ New events)│ ← logged in only: a row of
│ (👁 Seen) (♡ Interested)      │   buttons, the chosen one
│ (👍 Liked artists) (👎 …)     │   highlighted
│ [All categories        ▾]    │
│ [All venues            ▾]    │
│ [All time              ▾]    │
│ [25 results            ▾]    │
│ [× Reset]                    │
│                              │
├──────────────────────────────┤
│ [      Show results       ]  │
└──────────────────────────────┘
```

#### Content
- Title "Filters", ×, the "show" buttons in a row at the top (logged in only), the dropdowns one under the other at
  full width (category; venue; time; results per page), the reset, and the "Show results" button at the bottom (M17).
- Everything 44 px tall, 20 px icons, 16 px text (M17).
- The "show" buttons' icons take their colours (M14).

#### Actions
- **Show** (tap a button) / **category / venue / time / results per page** (pick an option) → applies at once, the list behind updates,
  the counter follows (M18, `filter` as today)
- **Reset** (tap) → resets every filter at once, as today (`filters-reset`)
- **Show results** (tap) → closes the panel, the list is already filtered (M18, `filters-show-results`, M22)
- **×** (tap) → closes the panel (M19, `filters-close`, M22)
- **Back gesture** → closes the panel, stays on the list (M19, no event)

#### States and messages
- Logged out: no "show" buttons, as today.
- Texts: "Filters", "Show results" (FR / NL with the build).

### "Show" dropdown (every screen size)

```
[♡ Interested        ▾]       ← closed: the icon in colour
 ┌──────────────────────┐
 │ ☰ All events         │  grey
 │ ✨ New events         │  grey
 │ 👁 Seen               │  grey
 │ ♡ Interested         │  red
 │ 👍 Liked artists      │  blue
 │ 👎 Disliked artists   │  red
 └──────────────────────┘
```

#### Content
- Only the icons take a colour, the texts don't (M14). The same red and blue as the cards' heart and thumbs.

#### Actions
- **An option** (pick) → applies at once, as today (`filter`)

#### States and messages
- Logged out: not shown, as today.

### Other screens (S1)
- The top bar, the pagination, the footer, the login / verify / profile pages, "Connect your AI" and `/events/[id]`:
  no new layout, only fixes where something overflows, is cut off or can't be reached at 375 px. Their clickable
  elements keep their analytics events.

## Data
- Nothing new is stored: no table, no column. The filters stay in the URL, as today.
- The preview and the Filters panel each add one step to the browser history while open (for the Back gesture). The
  filters' own URL changes stay as today.

## Limits and edge cases
- A phone held sideways (640 px or wider): the pop-ups fill the screen and the swipe works; the card and the filters
  get the computer layout, there is room for them.
- The pop-up itself never shows a focus ring around it; the buttons inside keep theirs (keyboard users).
- Width checked: 375 px (the briefing's phone).
- Swipe vs scroll: a gesture that is mostly vertical is a scroll. Only a clearly horizontal one is a swipe (M10).
- Swipe while a page is loading: ignored, like the disabled arrows.
- Swipe on a page without events (the next page is empty): as the arrows today (keeps going, or closes).
- Back after closing the preview or panel with × or "Show results": leaves the page as usual. The history step added on
  opening isn't left behind as a dead step.
- The Filters counter follows filters changed elsewhere (browser Back / Forward, the reset).

## Open questions
- None.

## Later
- Nothing pushed back during this step.
