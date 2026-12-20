# Feature 004: your artists · specs

Input: [briefing.md](briefing.md). Part: website.

## Goal
A logged-in user lists the artists they care about once, and sees in one tap which of them play in Belgium.

## Requirements

| # | Feature | Details |
|---|---|---|
| M1 | Paste field | `/<lang>/profile` has a section "Your artists" with a big text field and an "Add" button. Adding keeps what was already in the list. |
| M2 | Reading the text | One name per line; a text of one line is split on commas and semicolons. Bullets, numbers ("1.") and the other columns of a table row are left out. A name over 200 characters is left out. |
| M3 | Stored form | Lower case, no accents, trimmed, single spaces: "  ANGÈLE " → "angele". |
| M4 | Shared names | A name is one row in `artists`, however many users list it; `user_artists` links users to it. |
| M5 | The list | Under the field: how many artists, "See their events", then a plain vertical list: one name per line, a thin line between them, with a × at the right that takes it off this user's list. A long list scrolls. |
| M6 | Filter | The "show" filter (logged in) has "Your artists" (`?show=your-artists`): the events with at least one of the user's artists. |
| M7 | Matching | The event's artists are its participants, or a concert's title when it has none. Names are compared without accents, case, punctuation and a leading "The": "black keys" finds "The Black Keys", not "Black Keys Tribute". |
| M8 | Nothing listed yet | With the filter on and an empty list: "You haven't listed any artists yet." and a link to the profile. |
| M9 | Limit | 2000 artists per user; above it nothing is added and a message says so. |
| M10 | Account deleted | The user's list goes with the account; the names stay. |
| M11 | Languages | Every text in EN / FR / NL. |
| M12 | Analytics | `your-artists-add` (how many were added), `your-artists-remove`, `your-artists-events` ("See their events"), `your-artists-profile` (link of M8); the filter is the existing `filter` event (`show`). Never a name. |

# Status
- paste field, list, × (M1–M5, M9, M10) · done ✅
- filter "Your artists" (M6–M8) · done ✅
- translations, analytics (M11, M12) · done ✅
- rewrite for the revised briefing (merged into the liked / disliked artists, 2026-12-20); the table above describes the
  first version, as built 🔲
