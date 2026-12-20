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
The user asked Claude Code to assume the decisions and ask the questions at the end: every 🔲 is such an assumption.

### What "liked" means
- ✅ same model as the site: **interested** and **seen** belong to an event, **like / dislike** to an artist. "I like
  this event" likes its main artist (the one with the thumbs on the card), and the AI says so; an event without an
  artist can only be marked interested or seen
- ✅ same side effects as the site: disliking an artist from an event marks that event as seen; "seen" covers every
  date of the show

### Connecting the account
- ✅ it works in Claude and in ChatGPT, so with OAuth: the user clicks "Connect" in the AI app, logs in on bel-events
  with the magic link and clicks "Allow"
- 🔲 no token to copy and paste: OAuth covers Claude, Claude Code and ChatGPT, a token would be a second way to do the
  same thing
- 🔲 an "Allow" page on the site, in English, French and Dutch: which AI app asks, and what it may do (see and change
  your marks; not your e-mail address, not the admin page)
- 🔲 the magic link must bring the user back to the "Allow" page, also when the mail opens in another tab
- 🔲 on the profile page, "Connected AI apps": name, date, and a "Disconnect" button with a confirmation
- 🔲 the user stays connected until they disconnect or don't use it for 30 days, like the site's login

### MCP
- 🔲 one address for everyone, `/api/mcp`: search works without an account, as today; the login is only asked when the
  user wants something personal, and from then on the marks are added to every result
- 🔲 an expired or disconnected login makes the AI app ask to connect again, it is not silently treated as "no account"
- 🔲 `search_events` gets the site's "show" filter (new, seen, interested, liked artists, disliked artists): "my
  interested events in Brussels this month" works with the filters that exist already
- 🔲 `search_events` and `get_event` return the user's marks for each event
- 🔲 new tools: mark an event (interested, seen; on or off), react to an artist (like, dislike, clear), list my artists
  (liked and disliked)
- 🔲 the marking tools are declared as writing tools: the AI app may ask the user to confirm

### Event cards in the chat
- 🔲 the same buttons and icons as the site's card: heart (interested), seen corner, thumbs for the artist; a tap saves
  at once, without writing a message to the AI
- 🔲 without an account: no buttons, one line "Connect your account" with a link
- 🔲 an AI app that doesn't show cards: the same actions by asking in words

### Explanation page
- 🔲 the existing "Connect your AI" page (`/connect-ai`) is extended, no second page: what the MCP is in plain words,
  what works without and with an account, steps per AI app, questions to try, how to disconnect
- 🔲 English, French and Dutch, like the rest of the site

### Not in this feature
- 🔲 importing a list of artists through the AI (feature 004 does it on the profile page)

### Approaches
- ✅ **OAuth 2.1**: works in Claude, Claude Code and ChatGPT, nothing to copy. ChatGPT only offers OAuth or no
  authentication, so a pasted token can't work there. Better Auth, which does the site's login, has the plugins for it:
  `@better-auth/mcp` and `@better-auth/cimd` (new packages, plus the `jwt` plugin it already contains)

## Notes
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
