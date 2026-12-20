# Feature 004: your artists

Part: website

## What it should do
Revised by the user on 2026-12-20. The first version (a separate "Your artists" list) was replaced by this one, built ✅.

- One state per artist and user: **liked**, **disliked** or nothing. No separate list of favourite artists: an artist
  could be a favourite and disliked at the same time.
- In the settings (profile page), a liked icon and a disliked icon: a tap shows that list under them.
- A big input field to paste a list of names: they are added to the list that is open (liked or disliked).
- Under the list, a "Clear all" button with a confirmation: it clears the open list only.
- The names are shown as the user typed them; a cleaned version in the database is only used for matching.
- The events list keeps "liked artists" and "disliked artists" in its "show" filter; "Your artists" leaves it.

## Decisions
- ✅ pasting **adds** to the list; every artist has a × to take it off
- ✅ a name pasted in one list that is in the other: a pop-up says so and asks; yes → it leaves the other list and goes
  into the open one
- ✅ an event matches when one of its artists has the same **whole** name (accents, case, punctuation and a leading
  "The" ignored): "Goldman" doesn't find "Goldman Symphonique"; looser would bring wrong finds (Air, M, Nits)
- ✅ the `artists` table stays, one row per artist: genres will be attached to it later (`docs/backlog.md`)
- ✅ a dislike and "seen" are **not linked**: disliking an artist, on a card or in the profile, never marks an event as
  seen. "Seen" / "new" only says whether the user looked at the event
- ✅ one name per line (a comma belongs to the name: "Tyler, The Creator"); a text of one line is split on commas and
  semicolons
- ✅ at most 2000 artists per user, liked and disliked together, the ones tapped on a card included; above it nothing is
  added and a message says so
- ✅ the artists already in "Your artists" become liked, except those the user disliked. They show in lower case without
  accents (the typed spelling wasn't stored) until the user pastes them again, which makes no duplicates
- ✅ the events list puts what the user likes first: events with a liked artist at the top, events with a disliked one at
  the bottom
