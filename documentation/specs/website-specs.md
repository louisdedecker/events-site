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
  - (task 00019) built with next-intl; strings in `messages/en.json`, `fr.json`, `nl.json`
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
- login process: see task 00013 (analysis done: passwordless e-mail login, link + 6-digit code, with Better Auth)

## Authenticated users
Same list as unauthenticated users, with extra options per event:
- **like** button
- **dislike** button: hides the event from the list (a filter shows the liked / disliked events again)
- **will attend** button
these actions are stored in the DB

 


## brainstorm
- suggestion feature: users suggest a venue
- theme: site should have a dark mode theme

## Status (2026-11-29)

| Feature | Status | Task |
|---|---|---|
| list of events + filters (venue, category, search) | done ✅ | 00011 |
| results per page | done ✅ | 00012 |
| date filter: all time / today / this week / this month (after the venues) | done ✅ | 00021, 00023 |
| only events with a date today or later (past events hidden) | done ✅ | 00022 |
| event detail overlay | done ✅ | 00014 |
| detail: header title / date / type – location, image opens the source page | done ✅ | 00020 |
| YouTube play button on concerts | done ✅ | – |
| responsive centred layout, top bar, footer | done ✅ | 00019 |
| last refresh timestamp (footer) | done ✅ | 00019 |
| multilingual EN/FR/NL (language button in the top bar) | done ✅ | 00019 |
| authentication (button in the top bar) | analysed, not built 🔲 | 00013 |
| like / dislike / will attend | not started 🔲 | after 00013 |
| venue suggestion | not started 🔲 | – |
| dark mode theme | brainstorm 🔲 | – |
