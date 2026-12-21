# Backlog

Things removed or put aside, to pick up later. Not planned yet: when one is, it becomes a feature
(`docs/features/NNN-…/`, see [project-methodology.md](project-methodology.md)).

## Info only the event details showed 🔲
The details pop-up (ⓘ on the card, a tap on the title) and the event's own page `/events/[id]` are removed
(2026-12-16, phone feedback). The card and the preview keep: thumbnail, title, first date + time + "(+N dates)",
category, the normal ticket price, a SOLD OUT label, subtitle, venue + city, the headliner with its thumbs, the venue
link; the preview's card also shows the tags.

What was only in the details, and is no longer shown anywhere on the site:
- **the big image** (the card has the thumbnail)
- **every date** in full, one row each: date, time, **doors time**, **room**, and the **status** (last tickets,
  cancelled, postponed, free, sold out); the card only shows the first date and how many others
- **the full address** of the venue (the card: venue and city)
- **the description** (the venue's text about the event)
- **the tags** (Pop, Rock, Indie…) on the event's own page; the preview's card shows them again since 2026-12-16
- **the session attributes** (e.g. "seated", "standing", when the venue gives them)
- **every participant** of every date, with its role (headliner, support), its stage time and area, **and thumbs
  for each one**; the card only has thumbs for the headliner (or the first participant)
- **the prices** per date ("Tickets €28 · Student €23 · …"); the card shows only the normal ticket ("€28")
- **the ticket link** per date (`ticket-link` event), when it differs from the event page
- **category-specific rows**:
  - movies: original title, director, cast, year, duration, countries, languages, age rating
  - theatre / comedy / dance: company, created by, duration, subtitles
  - exhibitions: artists, opening hours
  - every category: the performance language
- a second link to the venue's page under the image (`event-link` with place `details-image` / `details-link`)

The MCP's `get_event` tool still returns all of this to Claude: only the website stops showing it.

## Ideas
- **Tag cloud** 🔲: a cloud of the tags of the upcoming events (bigger = more events), a tap filters the list on that
  tag (phone feedback, 2026-12-16). The filter itself exists (`?tag=Pop`, the Filters panel's tag pills): the cloud
  would be another way in.
- **Tags for every venue** 🔲: AB has tags on 4 events only, OM and Reflektor on none. An AI step at import could
  suggest tags from the title and description, so the preview's tags (and a tag cloud) cover every venue (phone
  feedback "maybe use AI for that", 2026-12-16).
- **Search on a date** 🔲: typing "31/1" or "friday" in the search. Not done: the time filter covers it for now
  (2026-12-16).
- **Genres per artist** 🔲: give each artist its own genre tags (rock, techno, chanson…), filled in later by an import
  where an AI looks up the genres of an artist by name (2026-12-20). In the database: a genres column on the `artists`
  row, shared by every user who liked or disliked that artist. Could also give tags to the events of venues that have
  none (see "Tags for every venue").
- **Tappable tags in the chat** 🔲: the tags on the chat's event cards (feature 005) are plain text; a tap could ask the
  AI for a search on that tag (decided 2026-12-21: plain text for now).
