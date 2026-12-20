# Feature 004: your artists · tasks

Tasks 1 and 2 built the first version (a separate "Your artists" list; their `M` numbers are those of the first spec).
Tasks 3 and 4 merge it into the liked / disliked artists (briefing revised on 2026-12-20).

Input: [specs.md](specs.md). Part: website. No new library.

How it works, from the paste to the filter:
1. `profile/your-artists.tsx` (Client Component) sends the text as pasted to a **Server Action** (`profile/actions.ts`)
2. `parseArtistNames` (`src/lib/your-artists/names.ts`) takes the names out of it and cleans them:
   `"Angèle".normalize("NFD")` splits "è" into "e" + an accent character, which a regex then removes
3. `addToArtistList` (`src/lib/your-artists/artist-lists.ts`) writes them in one transaction:
   ```sql
   INSERT INTO artists (match_key, name) VALUES ('angele', 'Angèle') ON CONFLICT DO NOTHING;  -- known artist: nothing
   INSERT INTO user_artist_reactions (user_id, artist_id, artist_name, reaction) VALUES ('<user>', 12, 'Angèle', 'like')
     ON CONFLICT (user_id, artist_id) DO UPDATE SET reaction = 'like', artist_name = 'Angèle';  -- moves / new spelling
   ```
   This is a **many-to-many** relation: a user has many artists, an artist has many users, so a table in between
   holds the pairs
4. `getMarks` reads the artists with the other marks; `filterByShow` keeps the events with one of them

## Task 1: tables and logic
- Spec: M2–M4, M7, M9, M10
- ✅ `artists` and `user_artists` in `src/db/schema.ts`, migration `0007_your_artists.sql`
- ✅ `src/lib/your-artists/names.ts` (clean, parse, compare) and `your-artists.ts` (get, add, remove)
- ✅ tests: names (accents, lists, bullets, tables, other alphabets), database (shared names, limit, user deleted)
- ✅ docs: `docs/database/schema.md`, `docs/project-documentation.md`

## Task 2: profile and filter
- Spec: M1, M5, M6, M8, M11, M12
- ✅ "Your artists" in the profile, Server Actions
- ✅ "your-artists" in the "show" filter (dropdown, a wide button in the phone's panel), message for an empty list
- ✅ translations EN / FR / NL, analytics events (task 034's list)
- **STOP**:
  - ✅ (checked: ran all four) `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass
  - ✅ (checked: Chrome, real login) paste a messy list → 5 clean names; the filter shows their events, "ÉTIENNE DAHO"
    finds "Étienne Daho" (AB) and "ETIENNE DAHO" (OM)
  - ✅ (checked: Chrome) add and remove an artist, back to the list: the events follow
  - ✅ (checked: screenshots at 375 px, dark) profile and Filters panel

## Task 3: one liked / disliked state per artist (data and logic)
- Spec: M4–M7, M10, M13–M15, §Data, §Limits and edge cases
- ✅ migration: `artists` gets a unique match key, `user_artist_reactions` points to `artists` and keeps the typed
  name, the rows of both old tables move over (M14, the most recent reaction wins), then `user_artists` goes. The keys
  written by the SQL are the same as `artistMatchKey` gives (accents, "The", punctuation, "!!!", other alphabets)
- ✅ tests for the migration on old data: likes and dislikes kept, pasted names liked unless disliked, "The Black
  Keys" + "black keys" = one row
- ✅ one module for the lists (read a list, add names to it, take one off, clear it) that the thumbs use too; the limit
  counts both lists (M13); the old `your-artists` functions and table go
- ✅ adding to the disliked list marks the upcoming events of those artists seen, with the other dates
  (`src/lib/marks/same-show.ts`), except the interested ones (M10)
- ✅ the thumbs and the liked / disliked filters compare with `artistMatchKey` (M6, M7)
- ✅ a thumb tap over the limit is refused and the button goes back (M13)
- ✅ the profile's current section and its actions work on the liked list, so the app builds and runs after this task
  (task 4 replaces its screen)
- ✅ tests: database (add, move, spelling replaced, limit, clear one list, user deleted, disliked = seen, interested
  stays) and unit (matching in the filter)
- ✅ docs: `docs/database/schema.md`, `docs/project-documentation.md`
- **STOP**:
  - ✅ (checked: ran all four) `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass
  - ✅ (checked: psql before and after) the migration runs on the dev database: the number of likes and dislikes is the same before and after, plus the
    pasted artists
- ⏱️ Agent time: 6 min
- ⚠️ **Questions**:
  - ✅ At the 2000 limit, should a thumb tapped on a card show a message when it goes back? → yes, the same limit
    message as in the profile (task 5)

## Task 4: the two lists in the profile, and the filter
- Spec: M1–M3, M5, M8, M9, M11, M12, M16, M17, §Screens
- ✅ profile: liked / disliked buttons with their count, the field adding to the open list, the open list with ×, "See
  their events" (M1–M3, M5, M8)
- ✅ "Clear all" under the list with its confirmation (shadcn `AlertDialog`) (M9)
- ✅ "Your artists" leaves the "show" filter (dropdown, phone panel, icon, texts); an old `?show=your-artists` shows
  all the events (M11)
- ✅ the message and link for an empty liked / disliked list (M12)
- ✅ translations EN / FR / NL, unused texts removed (M16)
- ✅ analytics: `your-artists-list` on the two buttons (`list`), `your-artists-add` (`list`, `added`),
  `your-artists-remove` (`list`), `your-artists-clear` on the confirmation (`list`, `answer`), `your-artists-events`
  (`list`), `your-artists-profile`; task 034's list updated (M17)
- ✅ tests: the "show" options and the old link
- ✅ docs: `docs/project-documentation.md`, `docs/features/001-v1/specs/website-specs.md` (filter, status)
- ✅ going from the profile back to the events without a reload, a thumb tapped before shows what the profile's list
  says now, and the other way round: today an artist taken off the list keeps its lit thumb (M7, from Task 3)
- **STOP**:
  - ✅ (checked: ran all four) `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass
  - ✅ (checked: Chrome, throwaway user) paste "Angèle" in liked, then in disliked: it moves, the counts follow, it shows as typed
  - ✅ (checked: Chrome, throwaway user) on the events list, the thumbs of a pasted artist are lit; clearing the thumb takes it off the profile's list
  - ✅ (checked: Chrome, throwaway user) "Clear all" asks first, then empties the open list only
  - 🔲 on your phone: the two buttons, the field and the list look right, light and dark
  - 🔲 paste your own real lists and check that the events are the ones you expect
- ⏱️ Agent time: 6 min
- ⚠️ **Questions**:
  - ✅ Which list is open first? → the liked one when the page loads; coming back without a reload, the one that was open
  - ✅ With the liked or disliked filter on and an empty list, keep the link to the profile? → yes, and it opens the
    matching list (task 5)

## Task 5: changes from the answers
- Spec: M10, M12, M13, §Screens/Events list
- ✅ a thumb down on a card marks all the upcoming events of the artist seen, every date included, like the disliked
  list; the interested ones stay as they are, except the show tapped; the cards on the page change at once, without a
  reload; taking the thumb off un-sees nothing (M10)
- ✅ at the limit, a thumb tapped on a card goes back and the limit message of the profile shows, with the components
  the project has (no new library), read by screen readers too (M13)
- ✅ the link for an empty disliked list opens the profile on the disliked list (M12)
- ✅ translations EN / FR / NL for any new text; analytics for anything new that can be tapped
- ✅ tests: database (thumb down = all the artist's upcoming events, interested stays, the tapped show too, limit)
- ✅ docs: `docs/features/001-v1/specs/website-specs.md` (what a thumb down does)
- **STOP**:
  - ✅ (checked: ran all four) `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass
  - ✅ (checked: Chrome, throwaway user) a thumb down on an artist with two different shows: both leave "New events"
  - ✅ (checked: Chrome, throwaway user) at 2000 artists, a tapped thumb goes back and the message shows
  - ✅ (checked: Chrome, throwaway user) the disliked filter with an empty list: the link opens the profile on "Disliked"
- ⏱️ Agent time: 5 min

## Task 6: an event with a liked artist stays new
- Spec: M10
- ✅ disliking an artist (a thumb on a card, names added in the profile) leaves out the events where an artist the user
  likes plays too, and their other dates; the show whose card was tapped is marked seen anyway
- ✅ tests: database (event with a liked and a disliked artist, from a thumb and from a pasted list; the tapped show; an
  artist that moves from liked to disliked no longer protects the event)
- ✅ docs: `docs/features/001-v1/specs/website-specs.md` (what a dislike does)
- **STOP**:
  - ✅ (checked: ran all four) `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass
- ⏱️ Agent time: 1 min

## Task 7: a dislike no longer marks events as seen
Replaces what tasks 3, 5 and 6 built for "disliked = seen" (decided on 2026-12-20: "seen" / "new" is about the user
looking at an event, a dislike is about an artist).
- Spec: M10
- ✅ a thumb down on a card, and names added to the disliked list, change only the artist's reaction; the code for
  "disliked = seen" goes (server, the card's buttons, what only it used). "Seen" on every date of a show stays
- ✅ tests: database (a dislike from a thumb and from a pasted list leaves the marks as they are); the tests of the old
  rule go
- ✅ docs: `docs/features/001-v1/specs/website-specs.md`, `docs/database/schema.md`, `docs/project-documentation.md`
- **STOP**:
  - ✅ (checked: ran all four) `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass
  - ✅ (checked: Chrome, throwaway user) a thumb down on a new event: the thumb turns red, the corner keeps its sparkles, also after a reload, and the
    event is still in "New events"
- ⏱️ Agent time: 2 min

## Task 8: the events you like first
- Spec: M18–M20, §Screens/Events list
- ✅ the order "For you", a pure function in `src/lib/marks/` next to `filterByShow`, used by the events page before the
  pages are cut (M18, M20)
- ✅ the "Sort" control, in the filter bar and the phone's panel, logged in only, `?sort=date`; it survives the other
  filters, the pages and the preview's ‹ › arrows; "reset" goes back to "For you" (M19)
- ✅ translations EN / FR / NL
- ✅ analytics: the existing `filter` event with `filter: sort`, in the shape the other filters use; task 034's list
  updated
- ✅ tests: unit (the three groups, by date inside each, a liked or interested event with a disliked artist, seen
  doesn't move anything, no marks = by date), the `sort` parameter
- ✅ docs: `docs/features/001-v1/specs/website-specs.md` (order, filter), `docs/project-documentation.md`
- **STOP**:
  - ✅ (checked: ran all four) `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass
  - ✅ (checked: Chrome, throwaway user) like one artist and dislike another, reload the list: the first one's events are at the top of page 1, the
    other's at the end of the last page; "By date" puts them back at their date
  - ✅ (checked: Chrome) logged out: no "Sort", the list is by date
  - 🔲 the sort control looks right on your computer and in your phone's Filters panel
- ⏱️ Agent time: 4 min
- ⚠️ **Questions**:
  - ✅ Which order is the default when logged in? → "For you", "By date" one tap away
  - ✅ Are events marked "interested" at the top with the liked artists' ones? → yes
  - ✅ Where is the sort control on a computer? → left of the search
  - ✅ Does a tap on a card's tag, which clears the other filters, reset the order too? → no, the chosen order stays
    (built)

## Task 9: ask before moving an artist to the other list
- Spec: M4, M17, §Screens/"Already in the other list" question
- ✅ the "Add" action finds the pasted artists that are in the other list (compared with `artistMatchKey`) and, without an
  answer, writes nothing and returns their names; with an answer it moves them or leaves them, and adds the rest
- ✅ the question in the profile (shadcn `AlertDialog`, like "Clear all")
- ✅ translations EN / FR / NL
- ✅ analytics: `your-artists-move` (`list`, `count`, `answer`), never a name; task 034's list updated
- ✅ tests: database (asked and nothing written; yes; no; a name written differently, "the black keys"; the 2000 limit)
- ✅ docs: `docs/features/001-v1/specs/website-specs.md` or `docs/project-documentation.md` where they describe the lists
- **STOP**:
  - ✅ (checked: ran all four) `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass
  - ✅ (checked: Chrome, throwaway user) an artist in "Disliked", pasted in "Liked" with a new one: the question names the artist; No → only the new one is
    added; again with Yes → it leaves "Disliked" and is in "Liked"; Escape → nothing changes, the text stays
- ⏱️ Agent time: 4 min
- ⚠️ **Questions**:
  - 🔲 "No" when every pasted name is in the other list: nothing is added, so "Already in your list." would be wrong.
    Built: the field empties and no message shows. Is that ok, or do you want a message ("Nothing added.")?
