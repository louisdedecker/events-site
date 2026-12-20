# Feature 004: your artists

Part: website

## What it should do
Revised by the user on 2026-12-20. The first version (a separate "Your artists" list) is built; this one is not yet 🔲.

- One state per artist and user: **liked**, **disliked** or nothing. No separate list of favourite artists: an artist
  could be a favourite and disliked at the same time.
- In the settings (profile page), a liked icon and a disliked icon: a tap shows that list under them.
- A big input field to paste a list of names: they are added to the list that is open (liked or disliked).
- Under the list, a "Clear all" button with a confirmation: it clears the open list only.
- The names are shown as the user typed them; a cleaned version in the database is only used for matching.
- The events list keeps "liked artists" and "disliked artists" in its "show" filter; "Your artists" leaves it.

## Decisions
- ✅ pasting **adds** to the list; every artist has a × to take it off
- ✅ a name pasted in one list that was in the other moves to the open list
- ✅ an event matches when one of its artists has the same **whole** name (accents, case, punctuation and a leading
  "The" ignored): "Goldman" doesn't find "Goldman Symphonique"; looser would bring wrong finds (Air, M, Nits)
- ✅ the `artists` table stays, one row per artist: genres will be attached to it later (`docs/backlog.md`)

## To validate
- 🔲 one name per line; a text of one line is split on commas and semicolons
- 🔲 at most 2000 artists per user
- 🔲 the artists already in "Your artists" become liked, except those the user disliked
- 🔲 a thumbs down on a card also marks that event as seen: does importing a disliked list do the same for the events of
  those artists?
