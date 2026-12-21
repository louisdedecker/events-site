# Website specs

What the user-facing website must do. It consumes the data in PostgreSQL (see `api-specs.md`, D5) and lives in the
same Next.js app as the API (D1), at `/<language>/events` (`/en/events`, `/fr/events`, `/nl/events`, task 00019).

## Core features
- site needs to be responsive
  - central content but on smaller screens / mobile, takes up all width
- top horizontal content bar
  - title on the left, space
  - right container
- bottom container
  -  show last refresh timestamp (when the data was last imported)
  -  Created by Louis de Decker (link to https://www.linkedin.com/in/louis-de-decker-5b59444/) · supertoaster.be(https://www.supertoaster.be/) · v1.4.0 (show package version)
- site is multilingual: EN/FR/NL
  - default value based on browser value
  - put language button in right container
  - use n18n, put translation system/strings in translation files
  - (task 00019) built with next-intl; strings in `translations/en.json`, `fr.json`, `nl.json`
  - (task 00019) the language is in the URL (`/fr/events`); `/events` redirects to the browser's language (or the
    one chosen before, cookie), English when the browser asks for none of the three
  - (task 00019) one language for the whole site: the language button also sets the language of the event texts,
    the filter bar no longer has its own language dropdown (the API keeps `?language=`)

## Site title
- top bar (left) and browser tab, in the site's language, it follows the category filter (2026-12-11):
  **"Events in Belgium"** / "Événements en Belgique" / "Evenementen in België" with all categories, otherwise the
  category's: "Concerts in Belgium" / "Concerts en Belgique" / "Concerten in België"… (`translations/*.json`,
  `siteTitle`; the key: `src/lib/site-title.ts`). Other pages' tabs: `Se connecter · Événements en Belgique`
- category names start with a capital letter (EN / FR / NL): "Concert", "Théâtre", "Tentoonstelling"…

## Logo and colour (task 037)
- the teal ticket logo (`docs/design/ticket-logo-teal.svg`): tab icon, home-screen icon, top bar (left of the title)
- brand colour **#0E7C78**: primary buttons (▶ Preview, confirmations), focus rings

## Unauthenticated users
- consult the list of events, with filters
### event card
- per event: thumbnail, title of the event, …
- under the title, in the brand teal (a lighter teal in dark mode): the first date and time, "+N dates", the
  category, the **normal ticket price** ("€28": the price labelled Ticket / Tickets / Standard, never a student,
  social or VIP price; no such price → none shown) or a red **SOLD OUT** label when every date is sold out
  (2026-12-16)
- then the subtitle, venue and city, the artist with its thumbs
- tap anywhere on the card (thumbnail, text): opens the event's **preview** pop-up (task 035); its own buttons keep
  their action, and a tap in the buttons column (between or next to the buttons) does nothing
- **no event details** (2026-12-16): the details overlay, the ⓘ icon and the event's own page `/events/[id]` are
  removed (an old link goes to the list); what only they showed is in [backlog.md](../../../backlog.md)
- buttons on the right, stacked: **▶ Preview**,
  **Event link** (the original event page, organiser's site, in a new tab)
- the thumbnail sits at the top of the card
- every event: a **▶ Preview** button (task 035): on tap a pop-up opens with the top tracks of the card's artist
  (headliner / first participant, else the event title), without leaving the site:
  - Deezer's player, loaded as soon as the pop-up opens (80% of the screen height); the first song plays by itself
    (2026-12-19); on a phone it waits for a tap (feature 008: Deezer's widget can't be started from our page)
  - else up to 10 iTunes 30 s clips (the first one plays by itself too, on a phone as well: started from the tap,
    feature 008; one at a time, "Listen on Apple Music" links, iTunes credit)
  - else only a link to a YouTube search (no "no preview found" text); every preview also has a "More on YouTube"
    link with YouTube's icon
  - on top: "Event 3 / 78" (its place in the whole filtered list) and ×, then the event's card (the same component,
    with its thumbs, heart, eye and Event link, synced with the list, and the event's tags: a tap on one shows the
    events with that tag; YouTube and Spotify icons: a search for the artist on each); big ‹ › buttons outside
    the pop-up, left and right
    (and the ← → keys), to the previous / next event; past the last / first event of the page they load the next /
    previous page behind the pop-up and go on there
  - showing an event in the pop-up marks it as seen (logged in only)
  - closing the pop-up stops the music

### filter bar layout (2026-12-11)
- line 1: "All events" (the "show" dropdown, logged in only), then venue, category, time, tag (the tags of the
  upcoming events, most used first; `?tag=Pop`, 2026-12-16)
- line 2: logged in, the order ("For you" / "By date", feature 004; on a phone two buttons in the Filters panel), the
  search (takes the rest of the line), then the number of results ("25 results" / "25 résultats" /
  "25 resultaten", "All results"), then (x) reset
- the search looks in the title, subtitle, artists, venue, city and tags (not the description: a word somewhere in a
  long text gave surprising results; 2026-12-16); its placeholder says so: "Artist, venue, city, tag…". The API and
  the MCP still search the description too

### look (task 036)
- the controls are **shadcn/ui** components (`src/components/ui/`): the top bar (language dropdown, light / dark button,
  Log in / profile icon), the filter bar (search, dropdowns, reset), the pagination (Previous / Next / Mark all as seen, its
  confirmation), the card's buttons (▶ Preview, Event link)
- icons: **lucide** everywhere (heart, eye, thumbs, ×, arrows); YouTube's logo is its own
- the "show" dropdown has an icon on each option: all (list), new (sparkles, labelled "New"), seen (eye), interested (heart), liked
  / disliked artists (thumbs up / down); the other dropdowns are text only

### theme (light / dark)
- a button in the top bar, left of Log in / the profile icon: a moon in light, a sun in dark; a tap switches the theme
- before the first tap the site follows the device's setting; the choice is then kept in the browser (not in the
  account), logged in or not

## Authentication
- have an authenticate button in top bar on the right
  - (task 013) order `[EN ▾] [🌙] [Log in]`: Log in on the far right; once logged in it becomes the **profile icon**
    (a person); on a phone Log in is that icon too (no room for the text next to the site's title)
  - (task 013) pages: `/[locale]/login` (e-mail field, separate page, no modal), `/[locale]/login/verify` (the
    mail link's "Log in" button), `/[locale]/profile` (the user's e-mail + "Log out")
  - (feature 008) the profile is **Settings**, with tabs, each with its own address: **Profile**
    (`/profile`: e-mail, "Log out"), **Your artists** (`/profile/artists`), **Connect to AI** (`/profile/ai`: the
    connected AI apps and "How to connect your AI →"), **Your venues** greyed with a "Soon" badge (not a link); on a
    phone the tabs are a 2 × 2 grid. The old `/profile?artists=…` redirects to `/profile/artists?artists=…`
  - (task 013) after logging in, the user lands back where they were (filters and page included)
- login process: passwordless e-mail login with a **magic link** (Better Auth), sessions of 30 days, see task 013;
  a 6-digit code can be added later, needed before the mobile app
- **connecting an AI app** (feature 005): the AI app opens our authorize address, which leads to these two pages
  - login page: "**Claude** wants to connect to your bel-events account. Log in first."; after sending the mail: "After
    logging in, you come back to connect **Claude**." The mail's link leads to the Allow page, also in another tab.
    Already logged in: skipped
  - Allow page `/[locale]/connect-ai/allow`: the app's name, the account, what the app may do and won't see, the app's web
    address, where the user goes back to (said in words when it is an app on the user's own computer, like Claude Code);
    **Allow** and **Cancel** both go back to the AI app
  - a request that is incomplete, changed or older than 10 minutes: "This request has expired. Go back to your AI app and
    connect again."
  - an app that was already allowed isn't asked again, unless the app asks for it (Claude Code does)

## "Connect your AI" page
`/[locale]/connect-ai`, linked in the footer, for everyone (task 027, feature 005):
- what the AI app can do **without an account** and **with your account**, side by side
- the address of the MCP server, with **Copy**
- 3 steps per AI app: claude.ai / Claude Desktop, ChatGPT ("OAuth"), Claude Code
- connecting the account (ask something personal → Connect → log in → Allow), questions to try, and disconnecting (a link to
  the profile; an app not used for 30 days is disconnected by itself)

## Authenticated users
Same list as unauthenticated users, with extra options per event (task 028). These actions are stored in the DB.
Logged-out visitors see the buttons too: tapping one goes to the login page, which explains (EN/FR/NL) "keep track
of the artists you like, the events you’re interested in and the new events coming up".

- **"seen"** button (per event)
  - on the event card, the **bottom-left corner of the image** (2026-12-16, was an eye under "Event link"): a teal
    triangle with a white eye when seen, white sparkles when new; a tap toggles it
  - hovering shows what a tap does: "Mark event as seen" (or "Mark event as not seen" when it is seen)
  - a toggle: a seen event is hidden from the list (when the right filter is selected)
  - it applies to every date of a show (2026-12-20): the events with the same venue and exact same title, also a
    date added later or the show moved to another day. A second date of a seen show isn't a discovery
    - only while the seen date is still to come: an artist back with the same title after that is new again
    - "not seen" applies to every date too; "interested" stays per date
    - "Mark all as seen" leaves the interested dates as they are, as before
  - on tap the card grays out and stays on the page until the next page load
- **"like artist"** / **"dislike artist"** buttons (per artist, not per event)
  - an artist is a **participant** of the event (scraped `participants`), matched on the name ignoring case, accents,
    punctuation and a leading "The" (feature 004)
  - a **concert** without participants (AFAS Dome, Forest National and Lotto Arena almost never list them) has its
    **title** as its artist ("Nothing But Thieves"): thumbs on the card, counted by the liked / disliked filters
    (2026-12-16). Other categories without participants: no thumbs (a show's title is not an artist)
  - right of the artist name, thumbs up / thumbs down icons
  - event card: for the headliner only (or the first participant when there is no headliner); no artist = no thumbs
  - one or the other, never both; the tapped button is highlighted, tapping it again clears it
  - disliking an artist never changes **"seen"** (feature 004): "seen" / "new" says whether the user looked at the event,
    so the artist's events stay new until then
  - at most 2000 artists per user, both reactions together: above it the thumb goes back and a message says so
  - liking does nothing else for now (later: tell the user when a liked artist comes to town)
- **interested** button (per event): a **heart** icon, right after the title (icon only)
  - event card: the heart **right after the event title** (in its line of text, small: 20px, lined up with the
    title; a long title wraps and it follows its last line); the eye under the "Event link" button
  - a toggle, independent of the others: outlined when off, filled **red** when on
- new filter (logged-in only): **all** (default, seen ones grayed out) / new events (= not seen) / seen / interested /
  liked artists / disliked artists; with an empty liked / disliked list, a message and a link to that list in
  the profile
- **order of the list** (feature 004), logged in only:
  - **"For you"** (default): first the events with a liked artist or marked "interested", then the others, then those with a
    disliked artist; by date inside each group. A liked artist or "interested" wins over a disliked one
  - **"By date"** (`?sort=date`): as for logged-out visitors, who have no choice
  - "seen" doesn't move an event; a thumb or a heart changes the order at the next page load only
- **"Your artists"** in the profile (feature 004; its own Settings tab since feature 008): the liked and the disliked list, the same data as the thumbs; paste
  names into the open list, × takes one off, "Clear all" empties it after a question
  - a pasted artist that is in the other list: a question names it first (Yes moves it, No leaves it there, the rest is
    added either way; Escape adds nothing). A thumb on a card switches without a question
- **"Connected AI apps"** in the profile (feature 005; in the Connect to AI tab since feature 008): the apps the user allowed, with their name, their web address and
  the day, the oldest first; an app allowed twice is one line. **Disconnect** asks first ("Your marks stay on bel-events."), then the app's
  access stops at once. Logging out of the website disconnects nothing
  - an app not used for 30 days is no longer listed: connecting it again shows the Allow page again
  - none: "No AI app connected yet." and a link to the "Connect your AI" page
- **"Mark all as seen"** button left of "Next" (logged-in only), with an eye (the seen corner's icon): after a yes / cancel question it
  marks the events of the page as seen (except the "interested" ones); with "new events" the next events move up.
  Once the whole page is seen it becomes **"Mark all as new"** (sparkles, 2026-12-16). "Next" just goes to the next page

## Visitor statistics
- (task 034) visits and clicks are recorded in Umami (self-hosted): page views, **every item that can be clicked**,
  the filters and the search text
- never sent: e-mail, user id, login token; URLs are sent without what follows `?`
- every new feature records its events

## brainstorm
- suggestion feature: users suggest a venue
- theme: site should have a dark mode theme
- detail screen : ai agent rewrites text (for scraping purpotses-)
- show past events
- user space
  - user can encode artists he likes
  - user could encode banned artists? ban button too on card
- show location logo ?
- location city
- on thumb hover: plays song? for x seconds
- music genre?
- proper design
- site icon

## Status (2026-12-01)

| Feature | Status | Task |
|---|---|---|
| list of events + filters (venue, category, search) | done ✅ | 00011 |
| results per page | done ✅ | 00012 |
| date filter: all time / this week / this month (after the venues) | done ✅ | 00021 |
| event detail overlay | removed 2026-12-16 ✅ (its info: backlog.md) | 00014 |
| ▶ Preview on every event (button, tap on the card): the artist's top tracks (Deezer → iTunes → YouTube) | done ✅ | 035 |
| ⓘ icon on the card (event details) | removed 2026-12-16 ✅ | 035 |
| card: date line in teal, normal ticket price, SOLD OUT label; concert title as artist; search on artist / venue / city / tags | done ✅ | feature 002 |
| tag filter (dropdown / pills), tags in the preview as links, description on 3 lines, wider ▶ Preview on a phone | done ✅ | feature 002 |
| tags on every card (artist's line), YouTube and Spotify icons in the preview's card | done ✅ | feature 002 |
| "seen" as the image's corner (triangle + eye / sparkles), tag dropdown in the Filters panel | done ✅ | feature 002 |
| preview card: YouTube, Spotify, Event link under the card on every screen; "Mark all as new"; "show" option "New" | done ✅ | feature 002 |
| shadcn/ui controls + lucide icons, icons in the "show" dropdown | done ✅ | 036 |
| logo (tab icon, top bar), brand colour #0E7C78 | done ✅ | 037 |
| responsive centred layout, top bar, footer | done ✅ | 00019 |
| site title following the category, translated ("Concerts in Belgium", "Concerts en Belgique"…; top bar, tab) | done ✅ | – |
| last refresh timestamp (footer) | done ✅ | 00019 |
| multilingual EN/FR/NL (language button in the top bar) | done ✅ | 00019 |
| authentication: Log in / Profile button, login, verify and profile pages, prod mail (Resend) | done ✅ | 00013 |
| seen, like / dislike artist, interested (heart), new filter, "mark all as seen / not seen" button | done ✅ | 028 |
| connecting an AI app: its name on the login page, the Allow page (EN/FR/NL) | built ✅ | feature 005 |
| "Connected AI apps" in the profile: the list, Disconnect with a confirmation (EN/FR/NL) | built ✅ | feature 005 |
| "Connect your AI" page (how to use the MCP server, EN/FR/NL, footer link) | built ✅ · live in prod 🔲 | 027 |
| "Connect your AI": without / with an account, connecting and disconnecting it (EN/FR/NL) | built ✅ | feature 005 |
| events list cached between imports (server memory, cleared by the import) | built ✅ · prod check 🔲 | 033 |
| visitor statistics (Umami) | built ✅ · Coolify variables + prod check 🔲 | 034 |
| venue suggestion · bug report: feedback page + footer link (EN/FR/NL), messages stored in PostgreSQL, admin page (password, list, filters, status, delete) | built ✅ | feature 003 |
| Settings with tabs: Profile, Your artists, Connect to AI, Your venues ("Soon"); old `/profile?artists=` link redirected (EN/FR/NL) | built ✅ | feature 008 |
| suggestion form "Suggest something": three choices (a venue, a bug fix, something else) instead of the dropdown, fields per choice (EN/FR/NL) | built ✅ | feature 008 |
| preview on a phone: iTunes clips start from the tap, Deezer's widget waits for a tap | built ✅ · phone test ✅ | feature 008 |
| "Your artists": the liked and disliked lists in the profile (paste, remove, clear), the same data as the thumbs | built ✅ | feature 004 |
| order "For you" (liked artists and interested first, disliked artists last) or "By date", logged in | built ✅ | feature 004 |
| "seen" applies to every date of a show (same venue + title) | done ✅ | – |
| preview: the first iTunes clip plays by itself | done ✅ | – |
| light / dark theme button (top bar) | done ✅ | – |
| production deploy at https://bel-events.supertoaster.be (Coolify, Dockerfile) | image ready ✅ · live in Coolify ✅ | 008 |
