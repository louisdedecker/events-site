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

## Unauthenticated users
- consult the list of events, with filters
- per event: thumbnail, title of the event, …
- concert events: a **play** button that opens YouTube with the event title as the search term

## Authentication
- have an authenticate button in top bar on the right
  - (task 013) order `[EN ▾] [Log in]`: Log in on the far right; once logged in it becomes **"Profile"**
  - (task 013) pages: `/[locale]/login` (e-mail field, separate page, no modal), `/[locale]/login/verify` (the
    mail link's "Log in" button), `/[locale]/profile` (the user's e-mail + "Log out")
  - (task 013) after logging in, the user lands back where they were (filters and page included)
- login process: passwordless e-mail login with a **magic link** (Better Auth), sessions of 30 days, see task 013;
  a 6-digit code can be added later, needed before the mobile app

## Authenticated users
Same list as unauthenticated users, with extra options per event:
- **like** button
- **dislike** button
  - grays out event card or hides it (because default filter is "show liked or marked events). also grays out any other events fro mthat same artist
- **will attend** button
these actions are stored in the DB
- new filter lets user selected like/dislike/will attend 
 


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

## Status (2026-11-29)

| Feature | Status | Task |
|---|---|---|
| list of events + filters (venue, category, search) | done ✅ | 00011 |
| results per page | done ✅ | 00012 |
| date filter: all time / this week / this month (after the venues) | done ✅ | 00021 |
| event detail overlay | done ✅ | 00014 |
| YouTube play button on concerts | done ✅ | – |
| responsive centred layout, top bar, footer | done ✅ | 00019 |
| last refresh timestamp (footer) | done ✅ | 00019 |
| multilingual EN/FR/NL (language button in the top bar) | done ✅ | 00019 |
| authentication: Log in / Profile button, login, verify and profile pages | done ✅ · prod mail (Resend) 🔲 | 00013 |
| like / dislike / will attend | not started 🔲 | after 00013 |
| "Connect your AI" page (how to use the MCP server, EN/FR/NL, footer link) | built ✅ · live in prod 🔲 | 027 |
| venue suggestion | not started 🔲 | – |
| dark mode theme | brainstorm 🔲 | – |
| production deploy at https://bel-events.supertoaster.be (Coolify, Dockerfile) | image ready ✅ · live in Coolify ✅ | 008 |
