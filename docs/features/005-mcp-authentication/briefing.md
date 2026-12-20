# Feature 005: MCP authentication

Part: MCP, website

## What it should do
- The MCP knows who the user is, in **Claude and ChatGPT**: the user connects their bel-events account to their AI app.
- A clear UX for connecting the account.
- A page that explains the MCP.
- The user can ask their AI for the events they liked, disliked, etc.
- The user can mark an event as liked, disliked, etc. from their AI.
- A nice UX in the MCP that mimics the features the user has on the site.

## From the brainstorm
### What "liked" means
- ✅ same model as the site: **interested** and **seen** belong to an event, **like / dislike** to an artist. "I like
  this event" likes its main artist (the one with the thumbs on the card), and the AI says so; an event without an
  artist can only be marked interested or seen
- ✅ same side effects as the site: "seen" covers every date of the show; disliking an artist doesn't change "seen"
  (feature 004, M10)

### Connecting the account
- ✅ it works in Claude and in ChatGPT, so with OAuth: the user clicks "Connect" in the AI app, logs in on bel-events
  with the magic link and clicks "Allow"
- ✅ no token to copy and paste: OAuth covers Claude, Claude Code and ChatGPT, a token would be a second way to do the
  same thing
- ✅ an "Allow" page on the site, in English, French and Dutch: which AI app asks, and what it may do (see and change
  your marks; not your e-mail address, not the admin page)
- ✅ the magic link must bring the user back to the "Allow" page, also when the mail opens in another tab
- ✅ on the profile page, "Connected AI apps": name, date, and a "Disconnect" button with a confirmation
- ✅ the user stays connected until they disconnect or don't use it for 30 days, like the site's login

### MCP
- ✅ one address for everyone, `/api/mcp`: search works without an account, as today; the login is only asked when the
  user wants something personal, and from then on the marks are added to every result
- ✅ an expired or disconnected login makes the AI app ask to connect again, it is not silently treated as "no account"
- ✅ `search_events` gets the site's "show" filter (new, seen, interested, liked artists, disliked artists): "my
  interested events in Brussels this month" works with the filters that exist already
- ✅ with an account, `search_events` sorts like the site's default, "For you" (feature 004, M18); "by date" on request.
  Without an account: by date, as today
- ✅ `search_events` and `get_event` return the user's marks for each event
- ✅ new tools: mark an event (interested, seen; on or off), react to an artist (like, dislike, clear), list my artists
  (liked and disliked)
- ✅ the marking tools are declared as writing tools: the AI app may ask the user to confirm

### Event cards in the chat
- ✅ the same buttons and icons as the site's card: heart (interested), seen corner, thumbs for the artist; a tap saves
  at once, without writing a message to the AI
- ✅ one event in the chat has the design of the site's preview: the card, YouTube and Spotify links, the artist's songs
  (Deezer or iTunes), then every date with its tickets
- ✅ **parity with the site**: the chat shows the site's event cell and preview, not a design of its own: same parts, same
  order, same icons, labels and behaviour, on a wide and on a narrow screen. When the site's card changes, the chat's
  follows
- ✅ **▶ Preview** or a tap on an event opens its preview in the chat, in place of the list; ✕ goes back to the list
- ✅ the preview shown as the answer to a question about one event marks it as seen too, like a tap on a card; the seen
  corner undoes it. An AI app that doesn't show cards changes nothing: "seen" means the user saw the preview
- ✅ a list shows 5 events, then **Show more** adds the next ones in the same place, with "5 of 63 events" next to it
- ✅ without an account: no mark buttons, one line "Connect your account" with a link
- ✅ an AI app that doesn't show cards: the same actions by asking in words

### Shared with the site
- ✅ the site and the chat share what can be shared, so a change to the card is made once:
  - the small parts: heart, seen corner, thumbs, tags, date and price line, buttons, icons
  - the event cell built from them (`EventCard`), and the look of the player
  - the texts (EN, FR, NL) and the rules (ticket price, main artist, artist names), as they are
- ✅ not shared, because they work differently in an AI app: what a button does (the site: Server Actions, its own links
  and login; the chat: MCP tools, links opened by the AI app, the connected account), the preview's pop-up and
  navigation, the analytics. "Dates and tickets" and "Connect your account" exist only in the chat
- ✅ order of the work:
  1. a small test in Claude and ChatGPT: the site's card look in a chat card, the Deezer player, the size of the page
     (about 650 KB today). It goes badly → come back to this decision before going on
  2. split the site's components into look and actions, as its own task, with no visible change on the site
  3. the chat's cards, from the shared parts
- ✅ the chat may get a different card later: it then gets its own arrangement of the same small parts. The sign to
  split: more than 2 or 3 options on the shared card that only the chat uses
- the chat page then needs React and Tailwind in its build (`scripts/build-mcp-ui.mjs`, plain HTML strings today); a new
  package for it is asked first

### Explanation page
- ✅ the existing "Connect your AI" page (`/connect-ai`) is extended, no second page: what the MCP is in plain words,
  what works without and with an account, steps per AI app, questions to try, how to disconnect
- ✅ English, French and Dutch, like the rest of the site

### Not in this feature
- ✅ importing a list of artists through the AI (feature 004 does it on the profile page)

### Approaches
- ✅ **OAuth 2.1**: works in Claude, Claude Code and ChatGPT, nothing to copy. ChatGPT only offers OAuth or no
  authentication, so a pasted token can't work there. Better Auth, which does the site's login, has the plugins for it:
  `@better-auth/mcp` and `@better-auth/cimd` (new packages, plus the `jwt` plugin it already contains)

## Screens

**Click an image to open that screen in the clickable prototype** ([wireframes.html](wireframes.html)). Made-up events and data.

| | Screen | What it is for |
|---|---|---|
| ✅ | [Connect your AI](#connect-your-ai-extended) | the existing page `/connect-ai`, extended: what it does, how to connect |
| ✅ | [The AI app asks to connect](#the-ai-app-asks-to-connect) | the moment the user asks something personal; drawn by the AI app, not by us |
| ✅ | [Log in](#log-in-coming-from-an-ai-app) | the existing login page, saying which app wants to connect |
| ✅ | [Allow](#allow-an-ai-app) | new page: which AI app asks, and what it may do |
| ✅ | [Event cards, connected](#event-cards-connected) | the cards of a search in the chat, with the user's marks |
| ✅ | [One event, connected](#one-event-connected) | the site's preview in the chat: the event's card, the artist's songs, the dates |
| ✅ | [Event cards, no account](#event-cards-no-account) | the cards as today, plus one line to connect |
| ✅ | [Profile](#profile-connected-ai-apps) | the existing page, with the new section "Connected AI apps" |
| ✅ | [Disconnect, confirmation](#disconnect-confirmation) | dialog on the profile page |

### Connect your AI, extended
[![Connect your AI, extended](wireframes/explain.png)](wireframes.html#explain)
- what works without and with an account, side by side, before the steps
- copy the address; the steps per AI app; how to connect the account; questions to try; how to disconnect
- ChatGPT's step changes from "No authentication" to "OAuth"

### The AI app asks to connect
[![The AI app asks to connect](wireframes/connect.png)](wireframes.html#connect)
- click **Connect** → our login page
- its look and words differ per AI app: we can't change them

### Log in, coming from an AI app
[![Log in, coming from an AI app](wireframes/login.png)](wireframes.html#login)
- type the e-mail address, **Send login mail** → "Check your mail", which says the user comes back to connect Claude
- the login link in the mail → the existing "Welcome" page → the "Allow" page
- already logged in: this screen is skipped

### Allow an AI app
[![Allow an AI app](wireframes/allow.png)](wireframes.html#allow)
- **Allow** → back in the AI app, connected
- **Cancel** → back in the AI app, not connected
- shows which account is used; the AI app doesn't get the e-mail address

### Event cards, connected
[![Event cards, connected](wireframes/cards.png)](wireframes.html#cards)
- the site's event cell, one under the other (today's chat cards are a grid of small cards):
  - image, with the seen / new corner; title and heart
  - date (+ other dates) · category · price, or "Sold out"; the short description, 3 lines at most; venue, city
  - artist and thumbs; the first 2 tags
  - **▶ Preview** and **Event link**: on the right, or on one line under the card on a narrow screen
- a tap on the corner, the heart or a thumb saves at once; an event without an artist has no thumbs
- **▶ Preview**, or a tap anywhere else on the card → its preview (the next screen), in place of the list
- **Event link** → the venue's site
- 5 events, then **Show more** → the next ones under them; "5 of 8 events" says how many there are

### One event, connected
[![One event, connected](wireframes/event.png)](wireframes.html#event)
- the site's preview pop-up: the same event cell, with **YouTube**, **Spotify** (a search for the artist) and **Event
  link** under it, then the artist's songs: Deezer's player, or 30-second iTunes clips, the same source as the site
- opened from a list: "Event 2 / 8" and ✕ (back to the list) on top, ‹ › at the bottom to go through the events, with
  "Swipe for more events" on a phone; opening it marks the event as seen, like the site
- the answer to a question about one event: the same preview, without the number, ✕ and ‹ ›; it marks the event as
  seen too
- what differs from the site:
  - every date with its status, prices and **Tickets**, under the songs: the chat card shows them today
  - nothing plays by itself in a chat: the user taps play
  - ‹ › are always at the bottom (the site's narrow layout): a card in a chat has no room next to it
- to test first: whether Claude and ChatGPT let a card load Deezer's player and Apple's clips (the MCP Apps standard
  has `frameDomains` and `resourceDomains` for it). An app that refuses: the YouTube and Spotify links stay

### Event cards, no account
[![Event cards, no account](wireframes/no-account.png)](wireframes.html#no-account)
- the same event cells (5, then **Show more**) and preview, without the corner, the heart and the thumbs
- **Connect your account** → the "Connect your AI" page

### Profile, connected AI apps
[![Profile, connected AI apps](wireframes/profile.png)](wireframes.html#profile)
- per app: its name, the date it was connected, **Disconnect** → the confirmation
- no app: "No AI app connected yet" and a link to "Connect your AI"

### Disconnect, confirmation
[![Disconnect, confirmation](wireframes/disconnect.png)](wireframes.html#disconnect)
- **Disconnect** → the app leaves the list; the marks stay
- **Cancel** → back to the profile

## Notes
- Legal: update the legal / about page (EN, FR, NL) in this feature: the connected AI apps stored per account, the marks
  an AI app receives once the user allows it, and Deezer's / Apple's player in the chat.
- Analytics: add Umami events for every clickable item and every action that matters in this feature (the website's
  pages; the cards in the chat run inside the AI app, without our tracker).
- This feature replaces the unplanned idea "MCP v2, authenticated" of feature 001 (same OAuth plan).
- The functions that read and write the marks exist (`src/lib/marks/marks.ts`) and take a user id: the MCP tools call
  the same ones as the site.
- The artists follow feature 004: one liked / disliked list, no separate "Your artists" list.
- Technical points for the spec step: the plugins ask for better-auth 1.7.31 or later (1.7.29 installed); about 7 new
  tables for OAuth (clients, tokens, consents…) and one for the signing keys; the login is asked with an HTTP `401`,
  sent before the tool runs. Their docs accept only the newest MCP protocol (`legacy: "reject"`), ours also serves
  older clients: to test first.
- Trying it in claude.ai and ChatGPT needs a public https address: prod, or a tunnel to dev.
- Sources (2026-12-20): [Claude, connector authentication](https://claude.com/docs/connectors/building/authentication),
  [Claude, login only when needed](https://claude.com/docs/connectors/building/lazy-authentication),
  [ChatGPT developer mode](https://developers.openai.com/api/docs/guides/developer-mode),
  [Better Auth, MCP plugin](https://better-auth.com/docs/plugins/mcp)
