# Website specs

What the user-facing website must do. It consumes the data in PostgreSQL (see `api-specs.md`, D5) and lives in the
same Next.js app as the API (D1), at `/events`.

## Unauthenticated users
- consult the list of events, with filters
- per event: thumbnail, title of the event, …
- concert events: a **play** button that opens YouTube with the event title as the search term

## Authentication
- login process: see task 00013 (analysis done: passwordless e-mail login, link + 6-digit code, with Better Auth)

## Authenticated users
Same list as unauthenticated users, with extra options per event:
- **like** button
- **dislike** button: hides the event from the list (a filter shows the liked / disliked events again)
- **will attend** button

## Other features
- last refresh timestamp (when the data was last imported)
- suggestion feature: users suggest a venue

## Status (2026-11-28)

| Feature | Status | Task |
|---|---|---|
| list of events + filters (venue, language, category, search) | done | 00011 |
| results per page | done | 00012 |
| event detail overlay | done | 00014 |
| YouTube play button on concerts | done | – |
| authentication | analysed, not built | 00013 |
| like / dislike / will attend | not started | after 00013 |
| last refresh timestamp | not started | – |
| venue suggestion | not started | – |
