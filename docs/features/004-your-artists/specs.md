# Feature 004: your artists · specs

Input: [briefing.md](briefing.md). Part: website.

## Goal
- A logged-in user says once which artists they like and dislike, by pasting lists or with the thumbs on the cards.
- The events list then shows, with its "show" filter, the events of the artists they like (or dislike).

## Principles
- **One state per artist and user**: liked, disliked or nothing. The thumbs on a card and the lists in the profile read
  and write the same data.
- The name is kept **as the user typed it** for display; a separate match key is used to compare names.
- One row per artist, shared by every user, so genres can be attached to it later (`docs/backlog.md`).
- shadcn/ui controls, lucide icons, texts in EN / FR / NL, analytics on every clickable element (never a name).

## Requirements

### Must

| # | Feature | Details |
|---|---|---|
| M1 | Two lists | `/<lang>/profile`, section "Your artists": two buttons, liked (thumbs up) and disliked (thumbs down), each with its number of artists. A tap shows that list under them. Liked is open at first. |
| M2 | Paste field | A big text field and an "Add" button. The names are added to the **open** list; what was already in it stays. |
| M3 | Reading the text | One name per line (a comma belongs to the name); a text of one line is split on commas and semicolons. Bullets, numbers ("1.") and the other columns of a table row are left out. A name over 200 characters is left out. |
| M4 | Moving | A pasted name that is in the other list is never moved silently: a pop-up names these artists and asks. Yes → they leave the other list and go into the open one, with the rest of the paste. No → they stay where they are, the rest of the paste is added. No such name → no pop-up. A thumb on a card switches at once, without a question: the tap says it. |
| M5 | Names as typed | The lists show the names as the user typed them ("Angèle", "Étienne Daho"). Pasting a name again replaces its spelling, without a duplicate. A name that comes from a thumb shows as on the card. |
| M6 | Matching | Two names are the same artist without accents, case, punctuation and a leading "The": "black keys" = "The Black Keys", not "Black Keys Tribute". Whole names only. The same rule for the thumbs, the lists and the filter. |
| M7 | Thumbs = lists | A thumb tapped on a card puts the artist in that list, tapped again takes it off; the thumbs of a pasted artist are lit on every card of that artist. |
| M8 | Remove one | Each artist of the open list has a × that takes it off. |
| M9 | Clear all | A "Clear all" button under the open list, with a confirmation. It empties the open list only. |
| M10 | Dislike and seen not linked | Disliking an artist, in the profile or with a thumb on a card, never changes "seen": the events stay new until the user looks at them (the corner, the preview, "Mark all as seen"). The "New" filter shows them like any other new event. |
| M11 | Filter | The "show" filter keeps "Liked artists" and "Disliked artists"; "Your artists" leaves it. An old link with `?show=your-artists` shows all the events. |
| M12 | Nothing listed yet | With the liked (or disliked) filter on and that list empty: a short message and a link to the profile, which opens on that list. |
| M13 | Limit | 2000 artists per user, liked and disliked together, the ones from the thumbs included. Above it nothing is added and a message says so; a thumb tap goes back to what it was, with the same message. |
| M14 | Existing data | Every like and dislike stays. The artists of the first "Your artists" list become liked, except those the user disliked; they show in lower case until pasted again. |
| M15 | Account deleted | The user's lists go with the account; the artist rows stay. |
| M16 | Languages | Every text in EN / FR / NL. |
| M17 | Analytics | `your-artists-list` (which list is opened: `list`), `your-artists-add` (`list`, `added`: how many), `your-artists-move` (`list`, `count`, `answer`: yes / no / cancel), `your-artists-remove` (`list`), `your-artists-clear` (`list`, `answer`), `your-artists-events` (`list`, "See their events"), `your-artists-profile` (link of M12). The filter is the existing `filter` event. Never a name. |
| M18 | Order "For you" | Logged in, the events list is in three groups, each by date as today: **1** events with an artist the user likes, or marked "interested"; **2** the others; **3** events with an artist the user dislikes. A liked artist or "interested" wins over a disliked one. It applies to what the filters and the search leave, across all the pages. |
| M19 | Sort choice | Logged in, a "Sort" control, left of the search on a computer, in the Filters panel on a phone: "For you" (default, the plain URL) or "By date" (`?sort=date`). A tap on a card's tag clears the filters but keeps the order. Logged out: no control, always by date. |
| M20 | Seen doesn't move events | "Seen" greys an event out but doesn't change its place: otherwise marking a page seen would pull the next events up, and "Next" would skip them. With the "New" filter the seen events leave the list, as before. |

## Screens

### Profile: "Your artists"
```
Your artists
[ 👍 Liked 12 ]  [ 👎 Disliked 3 ]      the open one is highlighted

Paste a list of artists, one per line…
┌──────────────────────────────┐
│ Angèle                       │
│ The Black Keys               │
└──────────────────────────────┘
[ Add ]  2 artists added.

12 artists              [ See their events ]
Angèle                                    ×
──────────────────────────────────────────
The Black Keys                            ×
──────────────────────────────────────────
                                 [ Clear all ]
```
- **Content**: the two list buttons with their count; the field, whose intro says which list the names go to; the open
  list A to Z, one name per line, a thin line between them, a long list scrolls; "Clear all" under it, outside the
  scrolling part.
- **Actions**:
  - **Liked / Disliked** (tap) → shows that list; the text in the field stays, the message goes (M1)
  - **Add** (tap) → adds the names to the open list (M2–M5, M10)
  - **×** (tap) → takes the artist off (M8)
  - **See their events** (tap) → `/events?show=liked` or `?show=disliked` (M11)
  - **Clear all** (tap) → the confirmation (M9)
- **States and messages**:
  - added: "2 artists added." · nothing new: "Already in your list." · "No" to the question and nothing else to add:
    "Nothing added."
  - "Too many artists: 2000 at most." · "No artist name found in this text." · "Something went wrong, try again later."
  - an empty list: only the buttons and the field, no "See their events", no "Clear all"

### "Already in the other list" question
```
┌────────────────────────────────────────┐
│ Move 2 artists to your liked list?     │
│ They are in your disliked list:        │
│ Angèle, Korn                           │
│                       [ No ]  [ Yes ]  │
└────────────────────────────────────────┘
```
- **Content**: how many artists, which list they are in, their names as shown in that list; a long list of names scrolls.
- **Actions** (M4): **Yes** (tap) → moves them and adds the rest · **No** (tap) → adds the rest only · **Escape** → closes,
  nothing is added, the text stays in the field
- **States and messages**: while saving the buttons are disabled; an error keeps the dialog open with "Something went
  wrong, try again later."; afterwards the usual "… artists added." message

### "Clear all" confirmation
```
┌──────────────────────────────────┐
│ Clear your liked artists?        │
│ The 12 artists leave this list.  │
│             [ Cancel ] [ Clear ] │
└──────────────────────────────────┘
```
- **Content**: the question names the open list and how many artists leave it.
- **Actions**: **Cancel** (tap, Escape) → closes, nothing changes · **Clear** (tap) → empties the list, closes (M9)
- **States and messages**: while saving the buttons are disabled; an error keeps the dialog open with "Something went
  wrong, try again later."

### Events list
```
computer:  [ show ▾ ] [ venue ▾ ] …
           [ For you ▾ ] [ search        ] [ 25 results ▾ ] (x)
phone, Filters panel:  Sort   [ For you ] [ By date ]
```
- **Content**: the "show" filter without "Your artists": six options, on a computer and in the phone's panel (M11); the
  sort control (M19); the events in the order of M18.
- **Actions**:
  - **link to the profile** (tap) → the profile, on that list (M12)
  - **Sort** (choose) → the list in that order, from page 1 (M19)
- **States and messages**: "You haven't liked any artists yet." / "You haven't disliked any artists yet." + "Add
  artists" (M12)

## Data
- `artists`: one row per artist somebody liked or disliked: its match key (unique) and a name.
- `user_artist_reactions`: one row per user and artist: the reaction (like / dislike) and the name as that user typed it.
- `user_artists` goes away, its rows move to `user_artist_reactions` (M14).

## Limits and edge cases
- The same artist twice in one paste ("Angèle", "angele"): one row, the first spelling.
- Two reactions of one user that become the same artist with M6 ("The Black Keys" liked, "Black Keys" disliked): the
  most recent one stays.
- A name with (almost) nothing left after M6 ("!!!", another alphabet) is compared in lower case without accents.
- A pasted text over 100,000 characters: the "too many" message.
- A thumb or a heart tapped on a page changes the order only when a page is loaded again: the card doesn't jump away. An
  event can then be missed when going to the next page, one per event that changed group.

## Open questions
None: answered on 2026-12-20 ([tasks.md](tasks.md), ⚠️ Questions).

## Later
- Genres per artist (`docs/backlog.md`).

# Status
- first version: a separate "Your artists" list · replaced ✅
- one liked / disliked state, data moved (M4–M7, M13–M15) · done ✅ · task 3
- the two lists in the profile, filter, texts, analytics (M1–M3, M8, M9, M11, M12, M16, M17) · built ✅ · task 4
- changes from the answers: limit message on the cards, link to the matching list (M12, M13) · built ✅ · task 5
- a dislike no longer marks events as seen (M10) · done ✅ · task 7
- order "For you" and the sort choice (M18–M20) · built ✅ · task 8
- question before moving an artist from one list to the other (M4) · built ✅ · task 9
