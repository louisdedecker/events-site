# Feature 005: MCP authentication · tasks

Input: [specs.md](specs.md). Part: MCP, website.

How it works, from the question to the answer:
1. the AI app calls a tool that needs an account, without a token → our route answers HTTP `401` with a
   `WWW-Authenticate` header that says where our OAuth server is
2. the AI app opens `/api/auth/oauth2/authorize` in the browser → login page → Allow page → back to the AI app with a
   one-time **code**, which it exchanges for an **access token** (short) and a **refresh token** (30 days, renewed at each use)
3. it calls the tool again with `Authorization: Bearer <access token>`; our route checks the token, finds the user id in it
   and passes it to the tool, which calls the same functions as the website (`src/lib/marks/`)

The order: the OAuth server first (everything depends on it), then the tools, then the split of the site's card (the chat's
cards need it), then the chat, then the two website pages.

## Questions for the end
Choices made without asking, at the user's request (2026-12-20). Each one is built as "now"; an answer can change it.
- 🔲 **The test in Claude and ChatGPT was planned before the cards** (briefing, "order of the work", 1). It needs a public
  address and your accounts, so it comes at the end. If Claude or ChatGPT refuses the cards' look or the Deezer player:
  come back to the decision to share the components.
- ✅ **Which AI apps can connect?** → only the ones with a public metadata document (Claude, Claude Code, ChatGPT): open
  registration would let anyone on the internet add rows to our database
- ✅ **Rate limit with an account**: 60 requests a minute per user (per address without an account). A request costs
  little (one database query); the limit stops misuse (a script copying the database, a stolen token), and a person
  tapping cards (one request each) stays far below it
- ✅ **Tags on the chat's cards**: plain text, not links (a tap would need a new search by the AI); tappable tags are in
  [the backlog](../../backlog.md)
- ✅ **Legal text**: can this feature go live before the legal page? → yes, the page follows with feature 006 (what it must
  say is in the notes of its briefing)
- ✅ **Tailwind in the chat page's build**: `@tailwindcss/node` and `@tailwindcss/oxide` (already installed as parts of
  `@tailwindcss/turbopack`, so no new package) are declared in `package.json`, at the installed versions, so an update
  of `@tailwindcss/turbopack` that drops them can't break the build silently
  - ✅ added to `package.json` (`devDependencies`, 4.3.3)

## Task 1: the OAuth server
- Spec: M1, M4, M27, §Data
- ✅ packages: `better-auth` to 1.7.31 or later, `@better-auth/mcp` and `@better-auth/cimd` (decided in the briefing)
- ✅ the tables of the `jwt`, `mcp` and `cimd` plugins in `src/db/schema.ts` and a migration; user deleted → connections
  deleted
- ✅ the plugins in `src/lib/login/auth.ts`: `/api/mcp` as the protected resource, apps identified by their metadata
  document, no open registration, tokens stored hashed, refresh token 30 days from the last use, one scope for the marks
  plus `offline_access`; no e-mail address in a token or from an endpoint an AI app can call
- ✅ the `.well-known` addresses (authorization server, protected resource with and without the path) as Next.js routes
- ✅ logging out of the website leaves the connections alone
- ✅ tests: the metadata has what Claude and ChatGPT need (S256, `none`, metadata documents supported, `iss`); the whole
  flow with a test app (authorize, allow, code, token, refresh, refused redirect address, wrong code verifier); user
  deleted
- ✅ docs: `docs/database/schema.md`, `docs/project-documentation.md`, `docs/api-reference.md`
- **STOP**:
  - ✅ (checked: run) `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass
  - ✅ (checked: `db:migrate`, login with a Mailpit link in a browser) the migration runs on the dev database, and the website's login still works
  - ✅ (checked: curl) `curl` on the `.well-known` addresses shows the metadata, with the right addresses
- ⏱️ Agent time: 8 min
- ✅ fix after the last task: `next build` ran the `.well-known` routes and failed without secrets, as on Coolify; they now
  wait for a real request (checked: build in a clean copy without `.env.local`)
- 🔲 build the Docker image once (Docker Desktop couldn't reach Docker Hub on 2026-12-20), or let Coolify do it

## Task 2: log in and allow
- Spec: M2, M3, M28, M29, §Screens/Log in, §Screens/Allow an AI app
- ✅ the login page names the app that wants to connect, before and after sending the mail
- ✅ the login link leads back to the Allow page with the whole request, also in another tab; only our own paths
- ✅ the Allow page: app name and web address, the account, what it may do, Allow, Cancel, the messages of the spec. The
  app's name comes from outside: shown as text, cut when long
- ✅ the Allow page is at `/<locale>/connect-ai/allow` (`consentPage` in `auth.ts`) and shows the address the user is sent
  back to, as the MCP standard asks; for an app on the user's own computer (Claude Code, `localhost`) it says so (M3,
  from Task 1)
- ✅ translations EN / FR / NL
- ✅ analytics: `ai-app-allow`, `ai-app-cancel`; task 034's list updated
- ✅ tests: the request survives login and mail; a crafted or changed request is refused
- ✅ docs: `docs/features/001-v1/specs/website-specs.md`
- **STOP**:
  - ✅ (checked: run) `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass
  - ✅ (checked: Chrome, Claude's real metadata document) in the browser, logged out: an authorize address → login
    page with the app's name → mail in Mailpit → Allow page → Allow → the app's address with a code; Cancel → the app's address with an error
  - 🔲 the login and Allow pages look right on your computer and your phone, light and dark
- ⏱️ Agent time: 15 min

## Task 3: the MCP knows who asks
- Spec: M1, M4–M7, M13, §Limits and edge cases
- ✅ one module that answers "who is this request from?": nobody, a user, or a refused token (signature, issuer, audience,
  scope, expiry, and the connection still allowed: an access token stops working as soon as the user disconnects)
- ✅ `/api/mcp`: a refused token → `401` for every call; a personal call without a token → `401`; everything else works
  without an account. Decided on the parsed message before the tool runs, batches included, for 2025-era clients and the
  2026-07-28 protocol
- ✅ what ChatGPT needs besides the `401`: `securitySchemes` on each tool, `mcp/www_authenticate` in the answer
- ✅ the user id goes from the checked token to the tools, never from an argument
- ✅ the rate limit: per user with an account, per address without
- ✅ a first personal tool to prove it: list my artists (M13)
- ✅ tests: each case above, through the route
- ✅ docs: `docs/mcp-documentation.md`, `docs/features/001-v1/specs/mcp-specs.md`
- **STOP**:
  - ✅ (checked: run) `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass
  - ✅ (checked: curl) `search_events` without a token answers; `list_my_artists` without a token gives `401` and the header
  - ✅ (checked: curl, the whole flow on a local server) with a real token from the flow of task 2: `list_my_artists` answers; after removing the connection: `401`
- ⏱️ Agent time: 6 min

## Task 4: the personal tools
- Spec: M6, M8–M12, M14, M23, §Limits and edge cases
- ✅ `search_events`: `show`, `sort` and `offset`; "for you" by default with an account; the same functions as the site
  (`filterByShow`, the order of feature 004); asking for `show` or "for you" without an account is a personal call
- ✅ the marks in the results of `search_events` and `get_event`
- ✅ the tool that marks an event (interested, seen; on, off), declared as a writing tool like the next one
- ✅ the tool that reacts to an artist (like, dislike, clear), by name or by event, with the main artist in the answer
- ✅ descriptions and server instructions: what needs an account, "I like this event" = its main artist, say so
- ✅ no artist's name of a reaction and no token in the logs
- ✅ tests: each tool with the database (two users never see each other's marks), no artist, unknown or past event, the
  2000 limit, `offset` with every filter
- ✅ docs: `docs/mcp-documentation.md`, `docs/features/001-v1/specs/mcp-specs.md`
- **STOP**:
  - ✅ (checked: run) `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass
  - ✅ (checked: curl with a token from the whole flow, on a local server) with a real token and `curl`: mark an event interested → `show: interested` finds it, and the website shows the heart
- ⏱️ Agent time: 4 min

## Task 5: split the site's card in look and actions
- Spec: M24
- ✅ the event cell and its small parts (seen corner, heart, thumbs, tags, date and price line, buttons, the songs, the
  bar with ‹ ›) as components that only draw, with what a tap does passed in; nothing of Next.js, Server Actions or
  analytics in them
- ✅ the site's `EventCard` and preview use them, with its actions and analytics as they are
- ✅ the texts of the parts come from the same `translations/*.json` keys on both sides
- ✅ tests: what the parts show for an event (sold out, price, no artist, no image, more dates)
- ✅ docs: `docs/project-documentation.md`, and `CLAUDE.md` "## components" (where the shared look lives)
- **STOP**:
  - ✅ (checked: run) `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass
  - ✅ (checked: curl, 3 languages, logged out and with marks, 25 and all 623 events) the HTML of the events list is the same before and after, apart from generated ids
  - 🔲 the events list and the preview look and work as before on your computer and your phone
- ⏱️ Agent time: 11 min

## Task 6: the event cells in the chat
- Spec: M15–M17, M21, M28, §Screens/Event cards, connected, §Screens/Event cards, no account
- ✅ the build of the chat page: React, the shared parts and only the Tailwind classes used, in one HTML string; the size
  before and after in the docs
- ✅ the list: the shared cell, 5 events, "Show more", "5 of 63 events", nothing found; the theme of the AI app (light and
  dark)
- ✅ the data the cell needs in `structuredContent` (tags, artist, price, sold out), while the text for the model stays short
- ✅ the buttons call the marking tools; a failed save goes back; the other cards of the show or artist follow
- ✅ without an account: no mark buttons, the "Connect your account" line
- ✅ texts EN / FR / NL, from the `language` of the search
- ✅ tests: the state behind the list (more, marks, failed save, no event twice), without a browser
- ✅ docs: `docs/mcp-documentation.md`, `docs/project-documentation.md`
- **STOP**:
  - ✅ (checked: run) `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass
  - ✅ (checked: Chrome, production build, a token from the whole flow) the page in a local test host (an iframe that plays the AI app): 5 cells, Show more, a heart is saved in the
    database, no account = no buttons; at 375 px and 760 px, light and dark
- ⚠️ **Questions**:
  - ✅ The cells take the AI app's background colour: the app sends it in its host context
    (`--color-background-primary`); the site's white or black stays when the app sends none
    - ✅ `event-cards.page.tsx` (`applyContext`): that colour becomes the page's `--background`, which every
      `bg-background` of the cells and the "new" corner follow
    - 🔲 check in Claude and ChatGPT after the deploy (task 9): the cells have the chat's background, light and dark
- ⏱️ Agent time: 13 min

## Task 7: the preview in the chat
- Spec: M18–M20, M22, M28, §Screens/One event, connected
- ✅ the preview in place of the list (▶ or a tap on the card), ✕ back to the same place, "Event 2 / 8", ‹ ›, swipe on a
  phone, the next events loaded when needed
- ✅ a `get_event` answer shows the same preview without number, ✕ and ‹ ›
- ✅ the songs: the same source as `/api/artist-audio`, reached through the MCP; Deezer's player and Apple's clips allowed
  in the page's security rules; nothing plays by itself; blocked or failed → the links stay
- ✅ "Dates and tickets": every date with its status, prices and Tickets
- ✅ showing a preview marks the event as seen with an account, from the page, not from `get_event`
- ✅ texts EN / FR / NL
- ✅ tests: walking through the list, seen once per event, not without an account
- ✅ docs: `docs/mcp-documentation.md`
- **STOP**:
  - ✅ (checked: run) `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass
  - ✅ (checked: Chrome, production build, a token from the whole flow) in the local test host: list → preview → › → ✕; the event is seen in the database; the Deezer player loads
- ⚠️ **Questions**:
  - ✅ ✕ goes back to the event you looked at last, not to the one you tapped first, and the list gets longer when ‹ › went
    past its end: as on the website, you land where you were looking
  - 🔲 Showing a preview marks the event as seen with `mark_event`, a writing tool: an AI app could ask to confirm at each
    preview. Only a test in Claude and ChatGPT tells (task 9). If it does: no automatic "seen" there, or leave it?
- ⏱️ Agent time: 9 min

## Task 8: connected AI apps on the profile
- Spec: M25, M27–M29, §Screens/Profile, §Screens/Disconnect
- ✅ reading a user's connected apps and disconnecting one (its permission and all its tokens, in one transaction), only
  for the logged-in user
- ✅ the section on the profile with its confirmation (shadcn `AlertDialog`) and its messages
- ✅ translations EN / FR / NL
- ✅ analytics: `ai-app-disconnect`, `ai-app-disconnect-confirm` (`answer`), `connect-ai-link` (`place: profile`); task
  034's list updated
- ✅ tests: database (two apps, two users, the same app twice, the token refused afterwards)
- ✅ docs: `docs/features/001-v1/specs/website-specs.md`
- ✅ an app unused for 30 days has to be allowed again: its old "Allow" no longer counts (M4)
- ✅ the app's web address under its name in the list, as on the Allow page (M25)
- **STOP**:
  - ✅ (checked: run) `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass
  - ✅ (checked: Chrome, production build, tokens from the whole flow) in the browser: a connected app is listed; Cancel changes nothing; Disconnect removes it and its token gets `401`
  - 🔲 the section looks right on your computer and your phone, light and dark
- ⚠️ **Questions**:
  - ✅ An app unused for 30 days: ask to allow it again when it is connected again? → yes, the Allow page shows again
  - ✅ Add the app's web address under its name in the list? → yes, as on the Allow page
- ⏱️ Agent time: 4 min (+ 3 min changes)

## Task 9: "Connect your AI" and the documentation
- Spec: M26, M28–M30, §Screens/Connect your AI
- ✅ the page as in the wireframe, the link to the profile
- ✅ translations EN / FR / NL ("Free, no account needed" no longer fits)
- ✅ analytics: `connect-ai-copy` on the copy button, `connect-ai-profile` on the link to the profile; task 034's list updated
- ✅ feature 006's briefing, notes: what the legal page must say (connected AI apps stored per account, the marks an AI app
  receives once allowed, Deezer's and Apple's player in the chat)
- ✅ docs: `docs/mcp-documentation.md` (connecting an account, testing the login with a tunnel),
  `docs/features/001-v1/specs/website-specs.md`
- **STOP**:
  - ✅ (checked: run) `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass
  - 🔲 the page reads well in the 3 languages, on your computer and your phone
  - 🔲 after the deploy, **Claude**: refresh the tool list, new conversation, "Show my interested events" → Connect → log in
    → Allow → your events with their marks; tap a heart, open a preview, play a song
  - 🔲 the same in **ChatGPT**, with "OAuth"
  - 🔲 the same in **Claude Code** (`/mcp`), in words
  - 🔲 disconnect on the profile → the AI app asks to connect again
- ⚠️ **Questions**:
  - ✅ The page says "I like Stromae, remember that." as an example: a real Belgian artist, known in the 3 languages
  - 🔲 ChatGPT with "OAuth" may ask to log in as soon as the connector is added, also for someone who only wants to search. If
    your test shows it: say so on the page?
- ⏱️ Agent time: 4 min

## After the line
None: the spec has no Shoulds.
