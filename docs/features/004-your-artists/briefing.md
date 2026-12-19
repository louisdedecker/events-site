# Feature 004: your artists

Part: website

## What it should do
- In the profile: a big input field where the user can paste a list of artist names.
- The names are stored in the database, cleaned: lower case, trimmed, no accents.
- A name is stored once: users who list the same artist share it.
- On the main screen, a filter "Your artists": tapped, it shows the events of those artists.

## Claude's decisions
The user asked for everything to be built first, with the questions at the end
(`docs_ignored/feature_questions.md`, not in git). Each decision below waits for the user's review.

- 🔲 pasting **adds** to the list; under the field, every artist has a × to take it off
- 🔲 one name per line; a text of one line is split on commas and semicolons
- 🔲 an event matches when one of its artists has the same name (accents, case, punctuation and a leading "The" ignored)
- 🔲 "Your artists" is an option of the existing "show" filter, so it doesn't combine with "New"
- 🔲 separate from the liked artists (thumbs up): neither fills the other
- 🔲 at most 2000 artists per user
