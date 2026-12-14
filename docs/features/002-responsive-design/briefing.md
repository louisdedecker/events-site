# Feature 002: responsive design

Part: website

## What it should do
- Make everything responsive and look nice on mobile.
- All the pop-ups should fill the whole screen on a phone instead of appearing like a pop-up.
- The event items in the list don't look good on a phone: there's not enough width.
  - Put all the buttons (preview, event link, etc.) on a horizontal line, under the main artist name.
  - Preview on the far right: 👁, ⓘ, [Link], [▶ Preview].
- Same for the event card in the preview.
- The event details (the content) look OK as they are.
- In the full-screen preview, tell the user they can swipe left / right: "swipe for more events".
- In the "Show" dropdown, each icon takes the same colour as in the UI: the interested heart red, the thumbs' outline
  blue (liked) or red (disliked).

## From the brainstorm

### Today (what the code does)
- On a phone (~375 px) a card has three columns: the 160 px image, the text, a 96 px column of buttons
  (▶ Preview, event link, then ⓘ and the eye). The text keeps ~60 px: titles break every word or two.
- Three pop-ups: the event details (`event-modal.tsx`, native `<dialog>`, a box with a 1 rem margin), the artist
  preview (`artist-preview.tsx`, a box 80 % of the screen tall, the ‹ › arrows outside it), and the
  "mark this page as seen?" confirmation (shadcn `AlertDialog`).
- The filter bar wraps on 3–4 lines on a phone before the first event.
- Heart and eye are 24 px tall, thumbs 28 px: below the ~44 px a finger needs.
- The preview has no URL / history step: the phone's Back gesture leaves the list instead of closing it.

### Event card on a phone
- ✅ Below 640 px (Tailwind's `sm`), the button column moves to one line under the image and the text, as wide as
  the card, in this order: 👁, ⓘ, [Link], [▶ Preview] ([▶ Preview] has its computer size, [Link] takes the rest of the line). Computer screens keep today's layout.
  ```
  ┌────────┬──────────────────────────────┐
  │        │ Arctic Monkeys ♡             │
  │ image  │ Fri 12 Mar 20:00 · Concert   │
  │        │ Forest National, Brussels    │
  │        │ Arctic Monkeys 👍 👎          │
  ├────────┘                              │
  │ 👁  ⓘ  [    Link    ] [  ▶ Preview  ] │
  └───────────────────────────────────────┘
  ```
- ✅ The image is narrower on a phone (~96 px instead of 160), so the text fits on a small phone.
- ✅ Every list gets it, since they all use the one `EventCard`: `/events`, the profile, the card at the top of the
  preview (`inPreview`).

### Pop-ups on a phone
- ✅ Full screen and swipe only in a phone's browser (a small touch screen, upright or sideways). A narrow window on a
  computer keeps the pop-ups as boxes.
- ✅ Event details: full screen; × stays sticky at the top; content unchanged. Computer: today's centred box.
- ✅ Artist preview: full screen. Top to bottom: ×, the event card, Deezer / songs, then a bottom bar with ‹ › and
  the hint "swipe for more events" between them (small grey text, always visible, translated in every language).
  The card scrolls away with the songs; × and the bottom bar stay in place.
  ```
  ┌──────────────────────────────┐
  │                            × │
  │ [event card]                 │
  │ Deezer / songs …             │
  ├──────────────────────────────┤
  │  ‹  swipe for more events  › │
  └──────────────────────────────┘
  ```
- ✅ Swipe left / right in the preview moves between events, as well as the arrows. A swipe counts only when clearly
  horizontal, so scrolling the song list never jumps to another event. Computer: unchanged (arrows outside, no swipe).
- ✅ The phone's Back gesture closes the preview (as it already does for the details).
- ✅ The "mark this page as seen?" confirmation stays a small box on phones (one sentence, two buttons).

### Filters on a phone
- ✅ The search field stays visible; the dropdowns (show, category, venue, time, results per page, reset) go behind a
  "Filters" button that shows how many are on ("Filters · 2") and opens a full-screen panel with a "Show results"
  button. Computer: unchanged.
  ```
  [🔍 Search…      ] [⚙ Filters · 2]
  ─────────────────────────────────
  first event…
  ```

### Tap targets
- ✅ On a phone, heart, eye and thumbs get a larger invisible tap area (~44 px); the icons keep their size. The two
  thumbs touch each other (on a computer too); their areas grow outwards so they don't overlap.

### "Show" dropdown icons
- ✅ Only the icon takes the colour, not the text, in the list and in the closed dropdown: ♡ `text-red-600`,
  👍 `text-blue-600`, 👎 `text-red-600` (as in `marks/mark-buttons.tsx`). 👁, ✨ and ☰ stay grey (no colour in the
  cards either). On every screen size, not only phones.

### Analytics
- ✅ Swiping in the preview records `preview-swipe` (with the direction), apart from the arrows' clicks.
- ✅ The Filters button and the panel's "Show results" record their own events (names at the spec step).

### Approaches
- ✅ A. Same components, adapted to phones with CSS: Tailwind classes change the layout: `max-sm:…` (below
  640 px) for the card and the filters, `phone:…` (a phone's browser) for the pop-ups. New JavaScript only for the swipe (touch events, no
  library), the Back gesture (the preview adds a history step) and the Filters panel (shadcn **Sheet**,
  `npx shadcn add sheet`, from the bottom, full screen). Trade-off: longer class lists, but one version of everything,
  so nothing can be forgotten on one side.
- ✅ Ruled out, B. Separate phone versions of the components, picked by screen size: simpler code per version, but
  everything twice, breaks the one-`EventCard` rule, and needs JavaScript to pick the version (a flash on load).

## Notes
