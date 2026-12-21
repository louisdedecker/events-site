# Feature 008: settings and suggestions · specs

Input: [briefing.md](briefing.md). Part: website.

Written without the user's answers (they asked to go straight to the tasks and be asked afterwards): every choice that
comes from a 🔲 proposal of the briefing is listed under **Open questions**, and the requirements follow the
proposal until the user answers.

## Goal
- A logged-in user finds their settings sorted by subject: their account, their artists, later their venues, and the
  AI apps connected to their account.
- Any visitor sends a suggestion (a venue, a bug fix, something else) with fewer steps: one tap on what they suggest,
  then only the fields that fit.
- On a phone, the artist preview never stays silent while it looks like it should play: either the first song plays
  by itself, or nothing pretends to.

## Principles
- **Nothing lost**: every part of today's profile (e-mail, "Log out", "Your artists", "Connected AI apps") and of
  today's feedback form (fields, checks, limits, honeypot, rate limit, stored messages, admin page) works as before;
  only where it sits and how the type is picked change.
- **Old links keep working**: `/profile`, `/profile?artists=liked|disliked` (the events list's link, feature 004 M12),
  `/feedback`.
- **The type of a message keeps its stored values** (`venue`, `bug`, `other`): only the words on screen change, so the
  admin page and the stored messages stay as they are.
- **Autoplay only where it works**: what can't play by itself on a phone doesn't try (no player that looks broken).
- shadcn/ui controls, lucide icons, the brand colour through `primary`, texts in EN / FR / NL.
- Analytics on every clickable element, anonymous (`CLAUDE.md` "# ANALYTICS"): never an e-mail, a venue name, a
  message or an app's name.

## Requirements

### Must

| # | Feature | Details |
|---|---|---|
| M1 | Settings page | The profile page is called **Settings** (page title, browser tab, the 👤 button's label). Logged out: the login page, coming back to the same tab afterwards (as today). |
| M2 | Tabs | Four tabs on top: **Profile**, **Your artists**, **Your venues**, **Connect to AI**. Each tab has its own address: `/profile`, `/profile/artists`, `/profile/ai`. The open tab is marked. On a phone the tabs make a 2 × 2 grid. |
| M3 | Profile tab | The user's e-mail and "Log out" (as today). |
| M4 | Your artists tab | Everything of feature 004's "Your artists", unchanged (two lists, paste, remove, clear, move, "See their events"). |
| M5 | Old artists links | `/profile?artists=liked` and `/profile?artists=disliked` open the Your artists tab on that list; the events list's link for an empty list (feature 004 M12) goes to the new address. |
| M6 | Your venues tab | Shown greyed with a "Soon" badge, not clickable. Nothing else is built for it in this feature. |
| M7 | Connect to AI tab | The connected AI apps with "Disconnect" and its confirmation (feature 005 M25, unchanged), then "How to connect your AI →", a link to the existing "Connect your AI" page. No app: "No AI app connected yet." and the same link. |
| M8 | "Connect your AI" page | Its link to the profile ("Connected AI apps") goes to the Connect to AI tab. |
| M9 | Suggest something | The footer link and the page's title become **"Suggest something"**. The page stays at `/feedback`. |
| M10 | Choices instead of a dropdown | Under the intro: **"Suggest:"** followed by three choices, tapped like buttons: **a venue**, **a bug fix**, **something else** (stored as `venue`, `bug`, `other`). The chosen one is highlighted; "a venue" is chosen when the page opens. Keyboard and screen readers: a group of toggle buttons, one pressed. |
| M11 | Fields per choice | A venue: venue name (required), city, website, "Anything to add?" (optional). A bug fix: "What went wrong?" (required), hint "On which page, what did you do, what happened?". Something else: "Your message" (required). All three: "Your e-mail" (optional) and "Send". |
| M12 | Nothing typed is lost | Switching the choice keeps what was typed in the message and the e-mail; the venue fields keep their text while hidden and come back with "a venue". Only the fields of the chosen type are sent. |
| M13 | Same checks | The checks, limits, error messages, honeypot, rate limit, thank-you message and "Send another message" of feature 003 stay as they are. |
| M14 | Autoplay investigated | The preview's autoplay is tested on an iPhone (Safari) and an Android phone (Chrome), with the Deezer widget and with the iTunes clips; what plays, what doesn't and why is written down in the feature folder (`notes.md`). |
| M15 | Autoplay on phones | A player that can be made to play by itself on a phone is fixed; one that can't gets no autoplay on a phone (`phone:`, a small touch screen): it waits for a tap, like in the chat. On a computer nothing changes. |
| M16 | Languages | Every new or changed text in EN / FR / NL. |
| M17 | Analytics | `settings-tab` (to: `profile`, `artists`, `ai`; `to` is already an allowed field) on each tab; `connect-ai-link` with place `settings` on "How to connect your AI →"; `feedback-type` (type: `venue`, `bug`, `other`) on each choice, replacing the dropdown's event; `feedback-link` stays on the footer link; the events of feature 004 and 005 stay. A test of autoplay sends nothing new. Never an e-mail, a name, a message or an app's name. |
| M18 | Spec status | `docs/features/001-v1/specs/website-specs.md` "# Status" lists the settings tabs, the suggestion choices and the autoplay on phones. |

### Should

None: the briefing asks for nothing beyond the Musts.

## Screens

Each image opens the same screen in the clickable prototype ([wireframes.html](wireframes.html)).

### Settings: Profile tab
[![Settings with tabs, the Profile tab open](wireframes/tabs.png)](wireframes.html#tabs)

[![Settings on a phone](wireframes/tabs-phone.png)](wireframes.html#tabs)

#### Content
- title "Settings"; the four tabs (M2), "Your venues" greyed with "Soon" (M6)
- "Profile": "E-mail" and the user's address; a box "Logged in on this browser." with "Log out" (M3)

#### Actions
- **Profile / Your artists / Connect to AI tab** (click) → that tab's address, the tab's content (M2) · `settings-tab`
- **Your venues** (greyed) → nothing (M6)
- **Log out** (click) → logged out, back to the events (as today) · `logout`

#### States and messages
- loading: "Loading…" (as today)
- logged out: the login page, then back to this tab (M1)

### Settings: Your artists tab
[![The Your artists tab](wireframes/tabs-artists.png)](wireframes.html#tabs-artists)

#### Content
- the tabs, "Your artists" marked; then feature 004's section as it is today (M4)

#### Actions
- **the tabs** → as above · `settings-tab`
- every control of feature 004 (lists, Add, ×, Clear all, move pop-up, See their events) → as today, with its events
  (`your-artists-list`, `your-artists-add`, `your-artists-move`, `your-artists-remove`, `your-artists-clear`,
  `your-artists-events`) (M4)

#### States and messages
- feature 004's messages, unchanged
- opened from `/profile?artists=disliked`: the disliked list is open (M5)

### Settings: Connect to AI tab
[![The Connect to AI tab](wireframes/tabs-ai.png)](wireframes.html#tabs-ai)

#### Content
- "Connected AI apps", its intro and the list (name, site, "Connected on …") (M7)
- "Connect another AI app", one sentence, "How to connect your AI →"

#### Actions
- **the tabs** → as above · `settings-tab`
- **Disconnect** (click) → the confirmation (feature 005) · `ai-app-disconnect`, `ai-app-disconnect-confirm`
- **How to connect your AI →** (click) → the "Connect your AI" page · `connect-ai-link` (place `settings`) (M7)

#### States and messages
- no app: "No AI app connected yet." and the link (M7)
- texts: "Connect another AI app" · "Ask Claude, ChatGPT or Claude Code about the events, your marks and your
  artists." · "How to connect your AI →"

### Settings, direction B: one page
[![Settings as one page with a side menu](wireframes/sections.png)](wireframes.html#sections)

The alternative to the tabs, not built unless the user picks it (Open questions): the four sections on one page, a menu
that jumps to each (on the side on a computer, a line on top on a phone).

### Suggest something: a venue
[![The suggestion form, a venue chosen](wireframes/suggest.png)](wireframes.html#suggest)

#### Content
- title "Suggest something", intro "A venue missing? Something broken? Tell us." (as today)
- "Suggest:" and the three choices, "a venue" highlighted (M10)
- venue name and city side by side on a computer, one under the other on a phone; website; "Anything to add?";
  "Your e-mail" with "So we can answer you."; "Send" (M11)

#### Actions
- **a venue / a bug fix / something else** (click, or Enter / Space) → highlighted, the fields of that choice
  (M10–M12) · `feedback-type` (type)
- **Send** (click) → as today (M13) · `feedback-submit` (type), `feedback-sent` (type)
- **Send another message** → as today · `feedback-again`
- **footer "Suggest something"** → this page · `feedback-link`

#### States and messages
- the errors of feature 003, under each field (M13); "Enter the venue's name." when the name is empty
- sent: "Thank you! Your message was sent." and "Send another message"

### Suggest something: a bug fix
[![The suggestion form, a bug fix chosen](wireframes/suggest-bug.png)](wireframes.html#suggest-bug)

#### Content
- "a bug fix" highlighted; "What went wrong?" with the hint "On which page, what did you do, what happened?";
  "Your e-mail"; "Send" (M11)
- "something else": the same, with "Your message" and no hint

#### Actions
- the same as "a venue"

#### States and messages
- empty message: "Enter a message." (feature 003)

### Preview on a phone (no new screen)
- Where autoplay works on a phone: the first song plays when the event is shown, as on a computer (M15).
- Where it can't: the player shows and waits for a tap; nothing else changes on the screen (M15).

## Data
- No change: no new table, no new column. The feedback types stay `venue`, `bug`, `other`.
- `notes.md` in this folder: the autoplay test results (M14).

## Limits and edge cases
- `/profile/artists?artists=disliked` and the old `/profile?artists=disliked` both open the disliked list (M5).
- A tab address while logged out: the login, then back to that tab (M1).
- An unknown tab address (`/profile/venues`, `/profile/xyz`): not found (404), like any unknown page.
- A choice switched after an error: the errors of the fields that leave are gone; the next "Send" checks again.
- A phone turned sideways or a tablet: `phone:` decides (feature 002); a tablet keeps the computer behaviour.
- Autoplay that works on one phone browser and not the other: the result per browser is in `notes.md`; the rule of M15
  follows what can be detected (a phone, not a browser brand), unless the test shows a fix that works on both.

## Open questions
- 🔲 the page's name: **Settings** (proposed), or keep "Profile"?
- 🔲 the layout: **tabs with their own address** (direction A, proposed) or one page with a menu (direction B)?
- 🔲 "Your venues": a greyed tab with "Soon" (proposed), or no tab until it's built?
- 🔲 the Connect to AI tab: the connected apps + a link to the "Connect your AI" page (proposed), or move the whole
  "Connect your AI" explanation into the tab?
- 🔲 the name of the suggestion page and link: **"Suggest something"** (proposed), or another ("Feedback", "Tell us",
  "Contact")?
- 🔲 the words of the choices: **a venue · a bug fix · something else** (proposed)? Also a fourth one ("an idea")?
- 🔲 a choice made when the page opens: **"a venue"** (proposed), or none (the fields appear after the first tap)?
- 🔲 autoplay: if the Deezer widget can't play by itself on phones, is switching it off there enough, or should iTunes
  clips (which can be started from the tap) be used on phones instead of the Deezer widget?

## Later
- "Your venues": choosing favourite venues (its own feature).
- Delete my account, in the Profile tab.
