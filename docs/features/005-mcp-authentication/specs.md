# Feature 005: MCP authentication · specs

Input: [briefing.md](briefing.md). Part: MCP, website.

## Goal
- A bel-events user connects their account to their AI app (Claude, Claude Code, ChatGPT) and asks for their own events:
  "which events am I interested in this month?".
- They mark events and like or dislike artists from the AI app, in words or with the buttons on the cards.
- Without an account, searching works as before.

## Principles
- **Same data and rules as the site**: interested and seen belong to an event, like and dislike to an artist; "seen"
  covers every date of the show, "interested" one date; a dislike never changes "seen" (feature 004, M10).
- **One address for everyone**: `/api/mcp`. The login is asked only when the user wants something personal.
- **OAuth 2.1 only**, no token to copy. An AI app never receives the user's e-mail address, and nothing it receives opens
  the admin page or the website's own login.
- **The server decides who the user is**, from the checked token, never from an argument of a tool.
- **The card is made once**: the site and the chat share the small parts, the event cell, the texts and the rules. What a
  button does, the pop-up and its navigation, and the analytics stay separate.
- shadcn/ui controls, lucide icons, the brand colour, texts in EN / FR / NL, analytics on the website's clickable elements.

## Requirements

### Must

| # | Feature | Details |
|---|---|---|
| M1 | Connect with OAuth | Claude, Claude Code and ChatGPT can connect a bel-events account: "Connect" in the AI app, login by magic link, "Allow", back in the AI app. The AI app identifies itself with its public metadata document. |
| M2 | Login in between | Not logged in: the login page says which app wants to connect. The login link brings the user back to the "Allow" page, also in another tab. Already logged in: the login is skipped. |
| M3 | Allow page | Which AI app asks (its name and its web address), what it may do and what it won't see, the account used. "Allow" connects, "Cancel" goes back without connecting. |
| M4 | Stays connected | Until the user disconnects, or 30 days without use; after that, connecting again shows the Allow page again. Logging out of the website doesn't disconnect an AI app. |
| M5 | Search without an account | `search_events`, `get_event` and `list_venues` work without a login, as today, sorted by date. |
| M6 | Login asked when needed | Something personal without a login (the "show" filter, the order "For you" asked for, marking, reacting, listing artists) → the AI app offers to connect. |
| M7 | Expired or disconnected | A login that is expired, wrong or disconnected makes the AI app ask to connect again, for every tool; never treated as "no account". Disconnecting works at once. |
| M8 | "show" filter | `search_events` gets `show`: new, seen, interested, liked artists, disliked artists. It combines with the other filters. |
| M9 | Order | `search_events` gets `sort`: "for you" (default with an account, feature 004 M18) or "date" (default without). |
| M10 | Marks in the results | With an account, each event of `search_events` and `get_event` has the user's marks: interested, seen, its main artist and the reaction to it. |
| M11 | Mark an event | New tool: interested or seen, on or off. |
| M12 | React to an artist | New tool: like, dislike or clear, by the artist's name or by an event (its main artist, named in the answer). An event without an artist: the answer says it can only be marked interested or seen. The limit of 2000 artists applies (feature 004, M13). |
| M13 | List my artists | New tool: the liked and the disliked artists, as the user typed them. |
| M14 | Writing tools | M11 and M12 are declared as writing tools; the AI app may ask to confirm. |
| M15 | Event cells in the chat | A search shows the site's event cell: same parts, order, icons, labels and behaviour, on a wide and a narrow screen. |
| M16 | Marks on the cards | With an account: seen corner, heart, thumbs. A tap saves at once, without a message to the AI; every card of that artist or show follows. It fails → the button goes back, with a message. |
| M17 | Show more | 5 events, then "Show more" adds the next ones under them; "5 of 63 events" next to it. |
| M18 | Preview in the chat | ▶ Preview or a tap on the card → the site's preview in place of the list: the card, YouTube, Spotify, Event link, the artist's songs (Deezer or iTunes, same source as the site), then every date with its status, prices and tickets. Nothing plays by itself. |
| M19 | Walk through | Opened from a list: "Event 2 / 8", ✕ back to the list, ‹ › at the bottom, swipe on a phone. Past the events loaded, › loads the next ones. |
| M20 | Preview = seen | With an account, showing a preview marks the event as seen, also as the answer to a question about one event. An AI app without cards changes nothing. |
| M21 | Cards without an account | Same cells and preview without corner, heart and thumbs, and one line "Connect your account" that opens the "Connect your AI" page. |
| M22 | Player refused | An AI app that blocks Deezer or Apple: the YouTube and Spotify links stay. |
| M23 | AI apps without cards | Everything can be asked in words; the tools answer with text. |
| M24 | Shared components | The site's event cell is split in look and actions, with no visible change on the site; the chat's cards use the look. |
| M25 | Connected AI apps | On the profile: each connected app with its name, its web address (a name can be copied by another app) and date, and "Disconnect" with a confirmation. The marks stay. |
| M26 | "Connect your AI" page | Extended: without / with an account, the address, steps per AI app (ChatGPT: "OAuth"), connecting the account, questions to try, disconnecting. |
| M27 | Account deleted | Its connections go with it. |
| M28 | Languages | Every new text of the website and of the cards in EN / FR / NL. The cards follow the `language` of the search. |
| M29 | Analytics | `ai-app-allow`, `ai-app-cancel` (Allow page), `ai-app-disconnect` (button), `ai-app-disconnect-confirm` (`answer`: yes / cancel), `connect-ai-link` (`place`), `connect-ai-copy` (copy button), `connect-ai-profile` (link to the profile). Never the app's name typed by somebody, the account or a token. None inside the AI app. |
| M30 | Legal text | What the legal / about page must say about this feature is handed to feature 006, which creates that page. |

### Should
None.

## Screens
Click an image to open that screen in the [clickable prototype](wireframes.html).

### Connect your AI, extended
[![Connect your AI, extended](wireframes/explain.png)](wireframes.html#explain)
- **Content**: what the MCP is, in plain words; two boxes "Without an account" and "With your account"; the address; steps
  for claude.ai / Claude Desktop, ChatGPT, Claude Code; "Connect your account" in 3 steps; questions to try; "Disconnect".
- **Actions**:
  - **Copy** (click) → copies the address (M26)
  - **profile** link (click) → the profile page (M25)
- **States and messages**: after a copy, "Copied" as today.

### The AI app asks to connect
[![The AI app asks to connect](wireframes/connect.png)](wireframes.html#connect)
- **Content**, **Actions**, **States and messages**: drawn by the AI app; its **Connect** opens our login page (M1, M6).

### Log in, coming from an AI app
[![Log in, coming from an AI app](wireframes/login.png)](wireframes.html#login)
- **Content**: the existing login page with "**Claude** wants to connect to your bel-events account. Log in first."
- **Actions**: **Send login mail** (click) and **Use another address** (click) → as today, the mail's link leads to the
  Allow page (M2)
- **States and messages**: after sending, "After logging in, you come back to connect **Claude**."

### Allow an AI app
[![Allow an AI app](wireframes/allow.png)](wireframes.html#allow)
- **Content**: "Connect Claude to bel-events?"; "You're logged in as …"; "Claude will be able to": see the events you
  marked as interested or seen, see the artists you like and dislike, change these marks when you ask; "Claude won't see":
  your e-mail address; "You can disconnect it at any time on your profile."; the app's web address.
- **Actions**:
  - **Allow** (click) → back in the AI app, connected (M3)
  - **Cancel** (click) → back in the AI app, not connected (M3)
- **States and messages**: not logged in → the login page; a request that is incomplete or expired: "This request has
  expired. Go back to your AI app and connect again."; saving: both buttons disabled; failed: "Something went wrong, try
  again later."

### Event cards, connected
[![Event cards, connected](wireframes/cards.png)](wireframes.html#cards)
- **Content**: the site's event cells one under the other, the first 2 tags, "5 of 8 events" (M15, M17).
- **Actions**:
  - **seen corner**, **heart**, **thumb up / down** (tap) → saved at once (M16)
  - **▶ Preview**, or anywhere else on the card (tap) → its preview (M18)
  - **Event link** (tap) → the venue's site
  - **Show more** (tap) → the next 5 (M17)
- **States and messages**: nothing found: "No events found."; loading more: the button is disabled; a failed save or load:
  "Something went wrong, try again later."; login gone: the "Connect your account" line.
- A tag isn't a link here: it would need a new search by the AI.

### One event, connected
[![One event, connected](wireframes/event.png)](wireframes.html#event)
- **Content**: the cell as in the site's preview, the songs, "Dates and tickets" (M18); from a list: the number, ✕, ‹ ›.
- **Actions**:
  - **corner, heart, thumbs** (tap) → as on the list (M16)
  - **YouTube**, **Spotify** (tap) → a search for the artist; **Event link** → the venue's site; **Tickets** → the ticket page
  - **✕** (tap) → back to the list, at the same place (M19)
  - **‹ ›** (tap), swipe on a phone → previous / next event (M19)
  - **play** (tap) → Deezer's player or an iTunes clip, one at a time (M18)
- **States and messages**: songs loading "Loading previews…"; failed or blocked: the links stay (M22).

### Event cards, no account
[![Event cards, no account](wireframes/no-account.png)](wireframes.html#no-account)
- **Content**: the same without corner, heart and thumbs; "Connect your account to mark events and like artists from here."
- **Actions**: as above without the marks; **Connect your account** (tap) → the "Connect your AI" page (M21)
- **States and messages**: as above.

### Profile, connected AI apps
[![Profile, connected AI apps](wireframes/profile.png)](wireframes.html#profile)
- **Content**: section "Connected AI apps": "These apps can see and change your marks on bel-events."; per app its name,
  its web address and "Connected on 14 December 2026" (M25).
- **Actions**: **Disconnect** (click) → the confirmation · **Connect your AI** (click) → that page
- **States and messages**: none: "No AI app connected yet." and the link.

### Disconnect, confirmation
[![Disconnect, confirmation](wireframes/disconnect.png)](wireframes.html#disconnect)
- **Content**: "Disconnect Claude?" "Claude can no longer see or change your marks. Your marks stay on bel-events."
- **Actions**: **Cancel** (click, Escape) → closes · **Disconnect** (click) → the app leaves the list (M25)
- **States and messages**: saving: buttons disabled; failed: "Something went wrong, try again later."

## Data
- New tables for OAuth: the AI apps known, the connections a user allowed, their tokens (stored hashed), the signing keys.
- The marks and the artists keep their tables.

## Limits and edge cases
- The same AI app allowed twice: one line on the profile.
- Two AI apps connected to one account: each is disconnected on its own.
- An event that is over can't be found, so not marked either; an unknown event: an error the AI can act on.
- A mark changes the order "For you": events loaded later can move. "Show more" never shows the same event twice.
- The rate limit of 60 requests a minute stays per address; with an account it counts per user, because all users of
  claude.ai come from the same few addresses.
- The logs never hold a token, an e-mail address or an artist's name a user reacted to.

## Open questions
The ones still 🔲 in [tasks.md](tasks.md) ("Questions for the end" and the tasks' ⚠️ questions): built with a default choice,
most need the test in the real AI apps.

## Later
- AI apps that can only register themselves (no public metadata document): open registration of apps.
- Importing a list of artists through the AI.

# Status
- OAuth server: tokens, 30 days, account deleted (M1, M4, M27) · done ✅ · task 1
- login and Allow page (M2, M3) · done ✅ · task 2
- tokens checked by the MCP, login asked when needed, list my artists (M1, M4–M7, M13) · done ✅ · task 3
- tools: marks, show, sort, marking, artists (M6, M8–M12, M14, M23) · done ✅ · task 4
- shared components (M24) · done ✅ · task 5
- event cells in the chat (M15–M17, M21) · done ✅ · task 6
- preview in the chat (M18–M20, M22) · done ✅ · task 7
- connected AI apps on the profile (M25, M27) · done ✅ · task 8
- "Connect your AI" and the legal text (M26, M30) · built ✅, test in the real AI apps 🔲 · task 9
- languages and analytics (M28, M29) · done ✅ · in each task
