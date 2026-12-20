# Feature 005: MCP authentication

Part: MCP, website

## What it should do
- The MCP knows who the user is: the user gets a token from their profile and puts it in their AI app.
- A clear UX for that: getting the token, and putting it in the AI app.
- A page that explains the MCP.
- The user can ask their AI for the events they liked, disliked, etc.
- The user can mark an event as liked, disliked, etc. from their AI.
- A nice UX in the MCP that mimics the features the user has on the site.

## From the brainstorm
The user asked Claude Code to assume the decisions and ask the questions at the end: every 🔲 is such an assumption.

### What "liked" means
- 🔲 same model as the site: **interested** and **seen** belong to an event, **like / dislike** to an artist. "I like
  this event" likes its main artist (the one with the thumbs on the card), and the AI says so; an event without an
  artist can only be marked interested or seen
- 🔲 same side effects as the site: disliking an artist from an event marks that event as seen; "seen" covers every
  date of the show

### Token
- 🔲 a "Connect your AI" block on the profile page: "Create a token", a name for it ("Claude on my laptop"), then the
  token with a copy button, shown **once**
- 🔲 several tokens per user, each with its name, creation date and last use, and a "Revoke" button with a confirmation
- 🔲 a token works until it is revoked: Claude can't change the token of an existing connector, the user has to remove
  the connector and add it again
- 🔲 only a hash of the token is stored; it is recognisable by a prefix (`bel_…`), and never logged or sent to Umami
- 🔲 a token only gives access to the MCP, not to the profile, the e-mail address or the admin page

### MCP
- 🔲 one address for everyone, `/api/mcp`: without a token, search works as today; with one, the user's marks are added
- 🔲 a wrong or revoked token is refused with a clear message, not silently treated as "no login"
- 🔲 `search_events` gets the site's "show" filter (new, seen, interested, liked artists, disliked artists): "my
  interested events in Brussels this month" works with the filters that exist already
- 🔲 `search_events` and `get_event` return the user's marks for each event
- 🔲 new tools: mark an event (interested, seen; on or off), react to an artist (like, dislike, clear), list my artists
  (liked and disliked)
- 🔲 the marking tools are declared as writing tools: the AI app may ask the user to confirm
- 🔲 asking for something personal without a token: the AI answers with the link to the explanation page

### Event cards in the chat
- 🔲 the same buttons and icons as the site's card: heart (interested), seen corner, thumbs for the artist; a tap saves
  at once, without writing a message to the AI
- 🔲 without a token: no buttons, one line "Connect your account" with a link
- 🔲 an AI app that doesn't show cards: the same actions by asking in words

### Explanation page
- 🔲 the existing "Connect your AI" page (`/connect-ai`) is extended, no second page: what the MCP is in plain words,
  what works without and with an account, steps per AI app, questions to try, how to revoke a token
- 🔲 logged in, the page has the link to create a token; logged out, the login button
- 🔲 English, French and Dutch, like the rest of the site

### Not in this feature
- 🔲 importing a list of artists through the AI (feature 004 does it on the profile page)

### Approaches
- ✅ **a token from the profile**, pasted in the AI app: simple to build and to understand. Works in Claude (web and
  desktop, every plan: "request headers", value `Bearer <token>`) and in Claude Code. Doesn't work in ChatGPT, which only
  offers OAuth or no authentication. On a Claude Team or Enterprise plan one token is shared by the whole organisation:
  the page must warn about it
- 🔲 **OAuth 2.1**, as a later addition: the user clicks "Connect", logs in with the magic link and approves; nothing to
  copy, works in ChatGPT too. More to build (consent page, extra tables, new packages `@better-auth/mcp` and
  `@better-auth/cimd`). The tools and the cards stay the same, only the way to recognise the user is added

## Notes
- This feature replaces the unplanned idea "MCP v2, authenticated" of feature 001 (its OAuth plan is the second approach).
- The functions that read and write the marks exist (`src/lib/marks/marks.ts`) and take a user id: the MCP tools call
  the same ones as the site.
- Feature 004's revised briefing (one liked / disliked list, no "Your artists" filter) isn't built yet: this feature
  follows that model.
- Sources (2026-12-20): [Claude, connector authentication](https://claude.com/docs/connectors/building/authentication),
  [Claude, add a custom connector](https://claude.com/docs/connectors/custom/add-unlisted),
  [ChatGPT developer mode](https://developers.openai.com/api/docs/guides/developer-mode),
  [Better Auth, MCP plugin](https://better-auth.com/docs/plugins/mcp)
