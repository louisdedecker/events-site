# Feature 008: settings and suggestions

Part: website

## What it should do
- **Reorganize the user settings screen** (today's profile page) into:
  - Profile: e-mail, log out, …
  - Your artists
  - Your venues (for later)
  - Connect to AI
- **Suggest a venue**: rename it to "suggest something", or find a better way.
  - Suggesting should be easier: no dropdown for the type; write "Suggest:" followed by clickable choices.
  - The input fields change depending on the choice.
- **Autoplay** of Deezer doesn't seem to work on mobile, but does on desktop: investigate. If there is no solution,
  disable it on mobile.

## Proposals
Written by Claude Code without asking (the user asked to go straight through to the tasks and ask afterwards). Each
one waits for the user's answer.

- 🔲 the page is called **Settings** (title and the 👤 button's label); its address stays `/profile`, so old links keep
  working
- 🔲 **tabs** (direction A in the wireframes), each tab its own address (`/profile`, `/profile/artists`,
  `/profile/ai`): Back and links work, and only the open tab is loaded. Direction B (one long page with a menu that
  jumps to each section) stays as the alternative
- 🔲 "Your venues" shows as a greyed tab with a "soon" badge, not clickable; the tab itself is built by a later feature
- 🔲 "Connect to AI" holds the connected AI apps (as today) and a link to the existing "Connect your AI" page; that page
  stays where it is (the footer and the AI apps link to it)
- 🔲 the footer link and the page title become **"Suggest something"**
- 🔲 the choices are **"Suggest: a venue · a bug fix · something else"** (the three types of today, renamed for the
  sentence); "a venue" is chosen when the page opens, so the form can be filled at once
- 🔲 the fields per choice: venue → name, city, website, "Anything to add?" (optional); bug fix → "What went wrong?"
  (required); something else → "Your message" (required); the e-mail (optional) under all three. What is typed in the
  message stays when the choice changes
- 🔲 autoplay: first a test on real phones (iPhone Safari, Android Chrome) of both players (Deezer widget, iTunes
  clips), then fix what can be fixed and switch autoplay off on phones where it can't. Likely: the Deezer widget is
  another site in a frame, which phones don't let play by itself; the iTunes clips are ours and can be started from
  the tap itself

## Screens
**Click an image to open that screen in the clickable prototype** ([wireframes.html](wireframes.html)).

### 🔲 Settings, direction A: tabs
[![Settings with tabs, the Profile tab open](wireframes/tabs.png)](wireframes.html#tabs)
- the tabs Profile · Your artists · Your venues (soon) · Connect to AI
- Profile: the e-mail and "Log out"

On a phone the four tabs make a 2 × 2 grid:

[![Settings on a phone](wireframes/tabs-phone.png)](wireframes.html#tabs)

### 🔲 Settings, Your artists tab
[![The Your artists tab](wireframes/tabs-artists.png)](wireframes.html#tabs-artists)
- everything of feature 004, unchanged, in its own tab

### 🔲 Settings, Connect to AI tab
[![The Connect to AI tab](wireframes/tabs-ai.png)](wireframes.html#tabs-ai)
- the connected AI apps with "Disconnect" (feature 005), then "How to connect your AI →"

### 🔲 Settings, direction B: one page
[![Settings as one page with a side menu](wireframes/sections.png)](wireframes.html#sections)
- the alternative: the four sections one under the other, a menu that jumps to each

### 🔲 Suggest something: a venue
[![The suggestion form, a venue chosen](wireframes/suggest.png)](wireframes.html#suggest)
- "Suggest:" and three clickable choices; a tap shows that choice's fields

### 🔲 Suggest something: a bug fix
[![The suggestion form, a bug fix chosen](wireframes/suggest-bug.png)](wireframes.html#suggest-bug)
- one message field ("What went wrong?") and the e-mail

## Notes
- The user wrote this in one go and asked Claude Code to go from the briefing to the tasks without questions, and to
  ask its questions afterwards (2026-12-21).
- Analytics: add Umami events for every clickable item and every action that matters in this feature
