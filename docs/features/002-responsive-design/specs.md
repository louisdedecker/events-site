# Feature 002: responsive design · specs

Input: [briefing.md](briefing.md). Part: website.

## Goal
- The site looks good and is easy to use on a phone (~375 px wide), for every visitor, logged in or not.
- Two limits:
  - **the pop-ups** (preview, swipe) look at the device: full screen and swipe only in a **phone's browser**, a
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
- **No event details** (2026-12-16): the details overlay, its ⓘ and the event's own page were removed; what they
  showed is in [backlog.md](../../backlog.md).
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
| M1 | Card: button line on a phone | Below 640 px, the card's button column becomes one horizontal line under the image and the text, as wide as the card: [Link], [▶ Preview]. [▶ Preview], the main action, takes the rest of the line; [Link] is only as wide as its text (36 px tall, like ▶ Preview). The preview's card: YouTube, Spotify, [Link] (M34). |
| M2 | Card: narrower image on a phone | Below 640 px the image is ~96 px wide (160 px on a computer), so the text fits on a 375 px screen without titles breaking every word or two. |
| M3 | Card: everywhere | M1 and M2 apply wherever the card is shown: `/events`, the profile lists, the card at the top of the preview. |
| M4 | Card: computer unchanged | From 640 px the card keeps today's layout (160 px image, button column on the right). |
| M7 | Preview: full screen on a phone | In a phone's browser the artist preview fills the whole screen. Top to bottom: a top bar ("Event 3 / 78" on the left: the event's place in the whole filtered list, not the page; × on the right, on every screen size), the event card and the Deezer player / songs (they scroll together, the card doesn't stay at the top), a bottom bar. × and the bottom bar stay in place. A window on a computer narrower than 640 px scrolls the same way, in its box. |
| M8 | Preview: bottom bar on a phone | The bottom bar holds ‹ on the left, › on the right and between them the hint "Swipe for more events" (16 px, medium weight, always visible, translated). Behind them the bar fills with a light teal from the left, the whole height of the bar, as far as the event's place in the list (event 39 of 78 → half the bar). The ‹ › arrows don't sit outside the pop-up on a phone. A window on a computer narrower than 640 px has the bar too (no room for the arrows outside the box), without the hint. |
| M9 | Preview: swipe | On a phone, a left swipe shows the next event and a right swipe the previous one, doing exactly what › / ‹ do, including loading the next / previous page past the last / first event of the page. Where the matching arrow is hidden (nothing further), a swipe does nothing. |
| M10 | Preview: only horizontal swipes | A swipe counts only when it is clearly horizontal: scrolling the song list up or down never moves to another event. |
| M11 | Preview: Back closes it | The phone's Back gesture (or the browser's Back button) closes the preview and leaves the user on the list where they were. |
| M12 | Preview: computer unchanged | On a computer or a tablet the preview keeps today's box (80 % of the screen tall), the arrows outside it, no hint and no swipe. |
| M13 | Confirmation stays small | The "mark this page as seen?" confirmation stays a small centred box on every screen size. |
| M14 | "Show" icon colours | On every screen size, in the dropdown's list, the closed dropdown and the panel's "show" buttons (M17), the icon (not the text) takes the colour it has in the cards: interested ♡ red, liked 👍 blue, disliked 👎 red. All (☰), new (✨) and seen (👁) stay grey. |
| M15 | Filters on a phone: search + Filters button | Below 640 px the filter bar is one line: the search field (takes the rest of the line), then a "Filters" button. Category, venue, time, results per page, reset and the "show" choice (logged in) move into the Filters panel. On a computer the bar is unchanged. The search's placeholder (every size) says what it looks in: "Artist, venue, city, tag…" (M30). |
| M16 | Filters button counter | The button reads "Filters · N", where N = the number of filters that narrow the list and are off their default: show (default "All events"), category, venue, time, tag. Results per page doesn't count. N = 0 → "Filters", without a number. |
| M17 | Filters panel | The button opens a full-screen panel (from the bottom) titled "Filter Events", a × at the top right and a "Show N results" button at the bottom (the number of events the filters give now, updated with each change: "Show 85 results", "Show no results"). Top to bottom: the "show" options (logged in) as two rows of three buttons, the icon left of a short label: All · New · Seen, then Interested · Liked · Disliked (the computer's dropdown keeps "All events", "Liked artists"…), the chosen one highlighted, not a dropdown; then venue, category, time, the tags (M32), results per page, the reset. The dropdowns, their options, the reset and "Show results" and the "show" buttons are 44 px tall, with 20 px icons. |
| M18 | Filters panel: applies at once | In the panel, each dropdown applies its value at once, as on a computer: the list behind the panel updates. "Show results" only closes the panel. Closing it another way loses nothing. |
| M19 | Filters panel: closing | The panel closes with ×, with "Show results" or with the phone's Back gesture (which then stays on the list). |
| M20 | Larger tap areas | On a phone, the heart and the two thumbs get an invisible tap area of ~44 × 44 px. The icons keep their size. The two thumbs touch each other, on every screen size; on a phone their tap areas grow outwards, away from the other thumb, so they don't overlap. The "seen" corner (M24) is a 56 px square. |
| M21 | Analytics: preview swipe | A swipe that moves to another event records `preview-swipe` with `direction` = `prev` / `next`. The arrows keep `preview-prev` / `preview-next`. |
| M22 | Analytics: Filters | `filters-open` (tap on "Filters", data `active` = N of M16), `filters-show-results` ("Show results"), `filters-close` (× of the panel). Closing with Back records nothing. The dropdowns, the "show" buttons and the reset in the panel keep their events (`filter`, `filters-reset`). |
| M24 | Seen: the image's corner | "Seen" is the bottom-left corner of the card's image, on every card and screen size (no eye button any more): seen → a teal (`bg-primary`) triangle with a white eye; not seen (new) → a triangle in the page's background colour (`bg-background`: white in light mode, dark in dark mode) with sparkles ✨ in the text colour (dark / white). A tap on the corner (a 56 px square) toggles it (`seen` event, as before). The image no longer fades when seen. Logged out: no corner. |
| M25 | Grey text readable in dark mode | The grey secondary text (footer, counts…) is lighter in dark mode (zinc-400 instead of zinc-500). The card's date and venue lines: M27. |
| M26 | Sold out on the card | When every date of an event is sold out, its date line ends with a red "SOLD OUT" label (white text on red, every screen size); the link's tooltip and screen-reader label add "Sold out". Analytics: `event-link` gets `sold-out: true` on those cards. |
| M27 | Card: date line in teal, with the price | The date line (date, time, +N dates, category) is in the brand teal: `text-brand-text`, the logo's teal in light mode, a lighter teal (#5EC8C2) in dark mode. It ends with the normal ticket price ("€28", "€22.50"): the lowest price labelled Ticket / Tickets / Standard over the dates; no such price (only VIP packages, student or social rates, or none) → no price; sold out → no price. The venue line is zinc-600 / zinc-300 in dark mode. |
| M28 | No event details | The details overlay, ⓘ, the title as a link and `/events/[id]` are removed. A tap on the card opens the preview (`preview` with place `card`); `/<locale>/events/<id>` redirects to the list (307). |
| M29 | A concert's title is its artist | A concert without participants (AFAS Dome, Forest National, Lotto Arena) gets its title as its artist: thumbs on the card, the preview plays it, the liked / disliked filters count it. Other categories without participants: no thumbs. |
| M30 | Search | The website's search looks in the title, subtitle, artists, venue, city and tags; not the description (a word somewhere in a long text gave surprising results). The API and the MCP also search the description. |
| M31 | Card: the tags | Every card shows the event's tags (Pop, Rock…), when the venue gives any, as small grey pills (20 px tall, 11 px text) at the right of the artist's line (the artist and thumbs stay on the left). The list's card shows the first 2, the preview's card every tag on a computer and the first 2 on a phone (more covered the artist and its thumbs). A tap on a tag shows the events with that tag (`/events?tag=Pop`, the other filters reset): the preview closes and Back returns to the list it was opened from. Analytics: `tag-link` with `tag`. |
| M34 | Preview: YouTube and Spotify | The preview's card has, in its button line, a YouTube icon (a YouTube search for the artist the preview plays, new tab) and a Spotify icon (`https://open.spotify.com/search/<artist>`, opens the Spotify app when it is installed), 36 px tall, like [Event link], 16 px apart, then [Event link], on one line under the image and the text, [Event link] taking the rest: on every screen (the preview's card uses the phone's layout on a computer too, with its 160 px image), no border around the logos. The "More on YouTube" link under the player is gone; the big YouTube link stays when there is nothing else to play. Analytics: `youtube-link` with source `card`, `spotify-link` with place `card`. |
| M32 | Tag filter | Every size: the list can be filtered on one tag (`?tag=Pop`, case and accents ignored). The tags offered are those of the events the other filters keep (venue, category, time, search, show), most used first; no tags (OM, Reflektor) → no tag filter at all; spellings that differ only in case or accents are one tag. Computer: a "tag" dropdown after time ("All tags", each tag with a 🏷 icon). Phone panel: the same dropdown under time (one tag at a time: "All tags" or the chosen one). A change records `filter` with `tag`. |
| M33 | Card: description on 3 lines | In the list the card's short description (the venue's subtitle) stops after 3 lines with "…"; the preview's card shows it whole. |
| M23 | Translations | Every new text ("Swipe for more events", "Event 3 / 78", "Filters", "Filter Events", "Show N results", the short "show" labels, "Sold out", the search placeholder, "All tags", "N more tags", the labels of the new buttons for screen readers) exists in EN / FR / NL. |

### Should

| # | Feature | Details |
|---|---|---|
| S1 | The other screens at 375 px | The top bar, the pagination, the footer, the login / verify / profile pages, "Connect your AI" and the event's own page (`/events/[id]`) are usable at 375 px: nothing overflows sideways, no text is cut off, every button can be reached. Problems found are fixed in place, without a redesign. |

## Screens

### Event card (phone, below 640 px)

```
┌────────┬──────────────────────────────┐
│        │ Arctic Monkeys ♡             │
│ image  │ Fri 12 Mar 20:00 · Concert   │ ← teal, then " · €28" or
│ ~96 px │ Forest National, Brussels    │   " · SOLD OUT" (M26, M27)
│        │ Arctic Monkeys 👍 👎   (Rock) │
├────────┘                              │
│ [ Link ] [         ▶ Preview        ] │
└───────────────────────────────────────┘
```

Computer (640 px and wider): unchanged, 160 px image, the buttons stacked in a column on the right.

#### Content
- Image (~96 px wide), title with the heart right after it, date · time · category · price or SOLD OUT (in teal,
  M26, M27), the description (3 lines at most, M33), venue and city, the headliner (or first participant, or a concert's title, M29) with its thumbs, then
  the button line.
- Seen / new: the image's bottom-left corner, a teal triangle with an eye, or a triangle in the background colour with sparkles (M24).

#### Actions
- **Card** (tap anywhere outside the buttons) → opens the preview, as today (M1)
- **Title** (tap) → as a tap on the card: opens the preview (M28)
- **♡ heart** (tap, ~44 px area) → toggles "interested", as today (M20)
- **👍 / 👎 thumbs** (tap, ~44 px areas) → like / dislike the artist, as today (M20)
- **Image corner** (tap, 56 px square) → toggles "seen" (M24)
- **[Link]** (tap) → the event's page on the venue's site, in a new tab, as today (M1)
- **Tag** (tap) → the events with that tag; in the preview, the preview closes (M31)
- **[▶ Preview]** (tap) → opens the preview, as today (M1)
- A tap on the button line between or next to the buttons does nothing (as in today's button column).
- Analytics: the existing events of every element, unchanged.

#### States and messages
- Logged out: the heart and thumbs are shown (no seen corner), and a tap goes to the login page, as today.
- No participants: no thumbs, except a concert, whose title is its artist (M29).

### Artist preview (phone)

```
┌──────────────────────────────┐
│ Event 3 / 78               × │
│ [event card + tags]          │
│ ▶YT ●Spotify [ Event link ]   │ ← scrolls with the songs
│ Deezer / songs …             │ ← scrolls
├──────────────────────────────┤
│▓▓‹  Swipe for more events  › │ ← ▓ progress, grows to the right
└──────────────────────────────┘
```

Computer: box 80 % of the screen tall, ‹ › outside it, no hint, no swipe; the card has the same button line as on a phone (M34).

#### Content
- "Event 3 / 78" at the top left, × at the top right, the event's card (M1 layout, with its tags, M31), the player
  or the clips or the YouTube link (they fill the rest of the screen; the card scrolls with them), the bottom bar
  (M7, M8).
- Bottom bar: ‹ on the left, the hint "Swipe for more events" in the middle (16 px), › on the right, a light teal
  fill behind them from the left, as far as the event's place in the list (M8).

#### Actions
- **×** (tap) → closes the preview, the music stops (`preview-close`, as today)
- **‹** (tap) → previous event, or the previous page past the first event (`preview-prev`, as today)
- **›** (tap) → next event, or the next page past the last event (`preview-next`, as today)
- **Swipe left** → as › (M9, `preview-swipe` with `direction: next`, M21)
- **Swipe right** → as ‹ (M9, `preview-swipe` with `direction: prev`, M21)
- **Vertical scroll** → scrolls the card and the songs together, never changes the event (M7, M10). Another event starts
  at the top
- **Back gesture** → closes the preview, back on the list where it was (M11)
- **The card's buttons** (heart, seen corner, thumbs, Link) → as in the list, synced with it, as today
- **Player / clips / "Listen on Apple Music" / "More on YouTube"** → as today, with their events

#### States and messages
- Loading the songs: "Loading previews…", as today. Error: "The previews couldn't be loaded.", as today.
- Loading another page (after › / ‹ or a swipe past the end of the page): the arrows are disabled as today, and a
  swipe does nothing until the page has arrived.
- First event of page 1: no ‹, a right swipe does nothing. Last event of the last page: no ›, a left swipe does
  nothing (M9). The hint stays.
- Hint text: "Swipe for more events", counter "Event 3 / 78" (FR / NL with the build).
- With "New events", the events seen in the pop-up leave the list: the counter's total shrinks as you go.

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
│ Filter events              × │
│                              │
│ [ ☰  ] [ ✨  ] [ 👁  ]        │ ← logged in only: two rows of
│ [All ] [New ] [Seen]         │   three tiles, the chosen one
│ [ ♡  ] [ 👍  ] [ 👎  ]        │   highlighted
│ [Int.] [Liked] [Disl.]       │
│ [All venues            ▾]    │
│ [All categories        ▾]    │
│ [All time              ▾]    │
│ [25 results            ▾]    │
│ [× Reset]                    │
│                              │
├──────────────────────────────┤
│ [    Show 85 results      ]  │
└──────────────────────────────┘
```

#### Content
- Title "Filter Events", ×, the "show" buttons at the top in two rows of three, icon then a short label (logged in only), the dropdowns one under
  the other at full width (venue; category; time), the tags (M32), results per page, the reset, and the "Show N results" button at
  the bottom, 44 px like the filters (M17).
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
- Texts: "Filter Events", "Show N results", the short "show" labels (FR / NL with the build).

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
