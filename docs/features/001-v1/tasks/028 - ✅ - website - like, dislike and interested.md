# 028 - ✅ - website - like, dislike and interested

Status: **built** ✅ (2026-12-01)

## Why
`docs/features/001-v1/specs/website-specs.md` ("Authenticated users"): a logged-in user marks events as **seen** or
**interested** (a heart), and **likes / dislikes artists**, stored in the database, with a filter to hide or show the events
they marked. Task 013 built the login (`users`, Better Auth sessions); this task builds the buttons on top of it.

## High-level overview
1. **Database:** two new tables (a Drizzle migration creates them):
   - `user_event_marks`: per user and **event**, `seen` and `interested`
   - `user_artist_reactions`: per user and **artist** (participant name), `like` or `dislike`
2. **Logic in `src/lib/marks/`:** plain functions (`setSeen`, `setInterested`, `setArtistReaction`,
   `markPageSeen`…) that take a `userId`. The website calls them now; the REST API for the mobile app and the
   MCP v2 tools call the same functions later (task 013, "Web first, mobile later").
3. **Buttons** on the event card (`src/components/event-card.tsx`) and in the detail overlay
   (`src/components/event-details.tsx`): small client components that call **Server Actions**, which check the
   session and call the `src/lib` functions. Logged out, the buttons are links to the login page.
4. **The list** loads the logged-in user's marks (`getMarks`: two small queries), so each card knows its state,
   and the new filter acts on the list in TypeScript, like the other filters (`filterByShow`).
5. **New filter** "show" in the filter bar, in the URL like the other filters (`?show=seen`…), logged-in only.
6. **"Mark all as seen / not seen"** button left of "Next" in the pagination (logged-in only).
7. **Login page text** (why log in) and every new label, translated EN / FR / NL.
8. **Docs:** `docs/database/schema.md`, `website-specs.md` (status), this task.

## Things already known
- Events are **upserted** by the import (`src/lib/import/import-events.ts`, `onConflictDoUpdate`), never deleted:
  a mark keeps pointing to its event across imports. The foreign key still gets `onDelete: "cascade"`, for the day
  old events are cleaned up.
- When the user is deleted (GDPR, later task), their marks go with them (`onDelete: "cascade"` on `user_id`).
- Artists are not a table: they are the `participants` JSON of the `sessions` table (`[{ name, role, time }]`,
  task 004). An artist reaction is stored by **name**, so it doesn't point to an event: liking "Lorde" once
  applies to every Lorde event, today's and the ones imported later.
- Names differ in case between venues ("Pierre de Maere" / "Pierre De Maere"), so the key is the name in lower
  case, trimmed; the name as shown is kept beside it.

## Sketch

### Tables
```ts
// src/db/schema.ts
export const userEventMarks = pgTable(
  "user_event_marks",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    eventId: text("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    seen: boolean("seen").notNull().default(false),
    interested: boolean("interested").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.eventId] })], // one row per user per event
);

export const artistReaction = pgEnum("artist_reaction", ["like", "dislike"]);

export const userArtistReactions = pgTable(
  "user_artist_reactions",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    artistKey: text("artist_key").notNull(),   // lower(trim(name)): "pierre de maere"
    artistName: text("artist_name").notNull(), // as tapped: "Pierre De Maere" (for the profile list, later)
    reaction: artistReaction("reaction").notNull(), // no row = neither liked nor disliked
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.artistKey] })], // like XOR dislike: one row per user per artist
);
```
The **composite primary keys** make "one row per user and event / artist" a rule of the database: tapping twice
can't create two rows, and an upsert (`INSERT … ON CONFLICT DO UPDATE`) sets the new state. One `reaction` column
makes "like and dislike at the same time" impossible; clearing a reaction deletes the row.

### Logic
```ts
// src/lib/marks/set-artist-reaction.ts
export const artistKey = (name: string) => name.trim().toLowerCase();

export async function setArtistReaction(userId: string, name: string, reaction: "like" | "dislike" | null) {
  const key = artistKey(name);
  if (reaction === null) {
    await db.delete(userArtistReactions)
      .where(and(eq(userArtistReactions.userId, userId), eq(userArtistReactions.artistKey, key)));
    return;
  }
  await db.insert(userArtistReactions)
    .values({ userId, artistKey: key, artistName: name, reaction })
    .onConflictDoUpdate({
      target: [userArtistReactions.userId, userArtistReactions.artistKey],
      set: { reaction, artistName: name, updatedAt: new Date() },
    });
}

// src/lib/marks/mark-page-seen.ts: "Mark all as seen", in one query
export async function markPageSeen(userId: string, eventIds: string[]) {
  await db.insert(userEventMarks)
    .values(eventIds.map((eventId) => ({ userId, eventId, seen: true })))
    .onConflictDoUpdate({
      target: [userEventMarks.userId, userEventMarks.eventId],
      set: { seen: true, updatedAt: new Date() },
      setWhere: eq(userEventMarks.interested, false), // decision 6: "interested" events are skipped
    });
}
```

### The filter on the list
The list already filters in TypeScript after `getEvents()` (category, search, date: `filter-events.ts`, task 011).
The "show" filter does the same: `getMarks(userId)` loads the user's marks once (two small queries: a user marks
tens or hundreds of events, not millions), then:
```ts
// src/lib/marks/filter-by-show.ts
switch (show) {
  case "new":      return events.filter((e) => !marks.events[e.id]?.seen);
  case "seen":     return events.filter((e) => marks.events[e.id]?.seen);
  case "interested":return events.filter((e) => marks.events[e.id]?.interested);
  case "liked":    return events.filter((e) => hasArtistWith(e, marks, "like")); // any participant liked
  // …
}
```
The same could be done in SQL (`NOT EXISTS (… user_event_marks …)`, `jsonb_array_elements(s.participants)` joined
to `user_artist_reactions`); worth it only if the list moves to SQL paging one day.

### Server Action (the website's entry point)
```ts
// src/app/[locale]/events/actions.ts
"use server";
export async function setSeenAction(eventId: string, seen: boolean) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("not logged in");      // never trust the client: check on the server
  await setSeen(session.user.id, eventId, seen);
  // no revalidatePath: the card stays on the page (grayed) until the next page load (decision 2)
}
```

### Button (client component, optimistic)
```tsx
"use client";
export function SeenButton({ eventId, title, initial, loggedIn }: Props) {
  const [mark, setMark] = useEventMark(eventId, initial); // the last tap in this tab, otherwise the server's state
  const save = useSave(loggedIn);                          // logged out: go to the login page instead
  return (
    <button data-seen={mark.seen} onClick={() => save(
      () => setMark({ seen: !mark.seen }),          // 1. the button changes at once
      () => setMark({ seen: mark.seen }),           // 3. if saving failed: back to what it was
      () => setSeenAction(eventId, !mark.seen),     // 2. the Server Action saves it
    )}>…</button>
  );
}
```
`useOptimistic` (React) was the first idea, but it goes back to `initial` as soon as the action ends, and the page is
not rendered again (decision 2): the button would flip back. So the state lives in a small context instead.

## Decisions
1. **Two kinds of marks** (2026-12-01, new concept): "like" / "dislike" are about the **artist**, "seen" and
   "interested" are about the **event**.
2. **"Seen"** button, per event, on the right of the event card: a toggle; a seen event is hidden from the list
   (with the right filter).
   - an **eye icon**, no text: **open** eye when not seen, **closed** eye when seen; hovering shows what a tap does
     ("Mark event as seen" / "Mark event as not seen", the native `title` tooltip; translated EN / FR / NL)
   - tapping "seen" **grays out** the card, which **stays on the page** until the next page load (new filter, other
     page, refresh): the cards don't jump, and a wrong tap can be undone at once
3. **"Like artist" / "dislike artist"**, per artist: thumbs up / thumbs down icons right of the artist name.
   - **an artist is a participant**: the `participants` of the scraped sessions (name + role: headliner, support,
     dj…; 702 of the 962 local sessions have some). The user likes or dislikes a **participant**, matched on the
     name ignoring upper / lower case ("Pierre de Maere" = "Pierre De Maere")
   - **event card**: thumbs for one participant only: the **headliner** (role `headliner`) when there is one,
     otherwise the first name in the list (the list is often in stage order: in 61 of the 702 sessions the
     first one is a support act or DJ)
   - **detail overlay**: thumbs for **every participant**
   - events without participants get no thumbs (only "seen" and "interested")
   - one or the other, never both; the tapped button is highlighted, tapping it again clears it
   - liking or disliking does nothing else for now (later: tell the user when a liked artist is in town); a
     dislike does **not** mark the event as seen
4. **"Interested"**, per event: a **heart** icon toggle, independent of the others; outlined when off, filled
   **red** when on, saved in the database, tap again to turn it off.
   The user flags an event they like the look of, without committing to go.
   - event card (Louis, 2026-12-11): icon only, 20px. The heart **right after the event title**, in its line of
     text (24px tall like the line, so it lines up; a long title wraps and the heart follows its last line). The
     "seen" eye and an **ⓘ** icon (opens the details) **under the "Event link" button**, in the buttons column
   - info view (detail overlay / page): the same heart and eye, the same way: small, right after the title (Louis,
     2026-12-11)
5. **New filter** (a dropdown in the filter bar, only shown to logged-in users; in the URL like the other filters,
   the default is the plain URL):
   - **all** (default, Louis 2026-12-11): seen ones included, grayed out; a seen event stays in the list, so
     opening its preview (task 035) doesn't make it disappear
   - **new events** (`?show=new`): every event the user hasn't marked seen
   - **seen**
   - **interested**
   - **liked artists**: events where any participant is an artist the user liked
   - **disliked artists**: events where any participant is an artist the user disliked
6. **No "dislike all" button.** Instead, a **logged-in** user has a **"Mark all as seen"** button left of **"Next"**
   in the pagination (Louis, 2026-12-11: a button of its own, no question when tapping "Next"):
   - a tap **asks first** (a small pop-up: yes / cancel); yes → the events of this page are marked seen and gray out,
     the user stays on the page. With the "new events" filter the seen events leave the list, so the page is
     **rendered again** and the next events move up
   - events marked **"interested"** are **not** marked seen: they stay in the "new events" list
   - once every event of the page is seen (the interested ones left out, also when seen one by one), the button
     **inverts**: **"Mark all as not seen"**, same question, then every event of the page is back to not seen
     (interested ones included)
   - an eye icon showing what a tap does: **closed** on "Mark all as seen", **open** on "Mark all as not seen"
   - "Next" is a plain link to page + 1, as for logged-out visitors
   - also shown when the list has a single page (no "Next")
7. **Logged-out visitors** see the **buttons** too ("seen", thumbs, heart); tapping one goes to the **login
   page**, and after logging in the user lands back where they were (task 013). The tap itself is not saved. The
   new filter and "Mark all as seen / not seen" stay logged-in only.
   - the login page shows a text explaining why to log in, translated EN / FR / NL (`translations/*.json`):
     - EN: "Log in to keep track of the artists you like, the events you’re interested in and the new events coming up."
     - FR: "Connectez-vous pour suivre les artistes que vous aimez, les événements qui vous intéressent et les
       nouveaux événements à venir."
     - NL: "Log in om de artiesten die je leuk vindt, de evenementen waarin je interesse hebt en de nieuwe evenementen
       bij te houden."
8. **Profile page**: no list of liked / disliked artists in this task; it becomes the unplanned task
   [profile - my artists.md](profile%20-%20my%20artists.md). The marked events are reachable through the new filter.
9. **REST endpoints for the mobile app**: not in this task. They come with the mobile app (`mobile app.md`, a big
   task to sort out later), as a thin layer over the same `src/lib/marks/` functions.

## Steps
- [x] ✅ database: the two tables in `src/db/schema.ts`, migration generated and applied (dev), `schema.md` updated
- [x] ✅ `src/lib/marks/`: `setSeen`, `setInterested`, `setArtistReaction`, `markPageSeen`, `getMarks`, with tests
- [x] ✅ Server Actions (session checked on the server)
- [x] ✅ list query: marks of the logged-in user on every event, `show` filter (new / all / seen / interested /
  liked / disliked), tests
- [x] ✅ event card: "seen" eye (grays out the card), thumbs for the headliner (or first participant),
  "interested" heart (red when on) right after the title, the eye and ⓘ under "Event link"
- [x] ✅ detail overlay: thumbs for every participant, heart, "seen" eye
- [x] ✅ logged out: the buttons link to the login page (back to the same page after login), login page text
- [x] ✅ filter bar: "show" dropdown, logged-in only
- [x] ✅ pagination: "Mark all as seen / not seen" left of "Next" (logged-in only), after a yes / cancel question → `markPageSeen` / `markPageNotSeen`, the page rendered again with `show=new`
- [x] ✅ translations EN / FR / NL for every new label
- [x] ✅ "interested" heart: column `attending` renamed `interested` (migration 0004), code, translations, docs
- [x] ✅ `website-specs.md` status updated, checks pass (`npm run lint`, tests, build)

## How it was built

### Files
| File | What |
|---|---|
| `src/db/schema.ts`, `drizzle/0003_user_marks.sql`, `drizzle/0004_rename_attending_to_interested.sql` | the two tables + the `artist_reaction` enum (migration generated by `npm run db:generate`) |
| `src/lib/marks/types.ts` | `UserMarks`: plain objects (a `Map` can't be passed to a Client Component) |
| `src/lib/marks/artists.ts` | `artistKey`, `eventArtists`, `cardArtist` (headliner, else the first participant) |
| `src/lib/marks/marks.ts` | `setSeen`, `setInterested`, `setArtistReaction`, `markPageSeen`, `getMarks` (database) |
| `src/lib/marks/filter-by-show.ts` | `SHOW_OPTIONS`, `filterByShow` |
| `src/lib/marks/viewer.ts` | `getViewer()`: logged in? + marks; a database error never breaks the page |
| `src/app/[locale]/events/actions.ts` | the 4 Server Actions: session checked, arguments validated with zod |
| `src/components/marks/marks-context.tsx` | `MarksProvider` (in `events/layout.tsx`): the taps of this tab, shared by the cards and the overlay |
| `src/components/marks/mark-buttons.tsx` | `SeenButton`, `InterestedButton` (heart), `ArtistThumbs` |
| `src/components/marks/mark-page-seen-button.tsx` | "Mark all as seen / not seen" + its question (native `<dialog>`), left of "Next" |
| `src/lib/marks/page-seen.ts` | `pageAllSeen`: which of the two the button offers |
| `event-card.tsx`, `event-details.tsx`, `event-filters.tsx`, `pagination.tsx`, `events/page.tsx`, the two `[id]` pages | wiring |
| `translations/*.json` | `marks`, `markPageSeen`, `filters.show*`, `login.why` |

### Things worth knowing
- **Server Actions are public endpoints.** `setSeenAction(id, true)` looks like a function call, but Next.js turns
  it into a `POST /…` with a `Next-Action: <id>` header that anyone can send. So each action reads the session
  itself (`getSession()`) and validates its arguments with zod (`z.boolean().parse(seen)`). Tested by hand: without
  the cookie → `Error: not logged in`, with `"yes"` instead of `true` → `ZodError`, nothing saved.
- **Graying out a card without making it a Client Component**: the "seen" button renders `data-seen="true"`, and
  the card has the Tailwind class `has-[[data-seen=true]]:opacity-50` (CSS `:has()`: "this `<li>` contains an
  element with `data-seen="true"`"). The state stays in the button; the card is still a Server Component.
- **One state for every copy**: the same artist can be on several cards, and an event is on its card and in the
  overlay. `MarksProvider` keeps "what was tapped in this tab" (`overrides`); every button shows
  `overrides ?? initial`. It lives in the `/events` layout, around the list and the `@modal` slot, so a tap in the
  overlay also shows on the card behind it.
- **"Next" → "yes" with "new events"**: the action saves, then `router.refresh()` renders the same URL again: the
  events just marked are gone and the next ones move up. With the other filters, `router.push(page + 1)`.
- **`markPageSeen` in one query**: `INSERT … ON CONFLICT DO UPDATE SET seen = true WHERE interested = false`
  (Drizzle's `setWhere`): new rows are inserted seen, existing "interested" rows are left alone.
- **Renaming a column with Drizzle** (`attending` became `interested`): `npm run db:generate` can't tell a rename
  from "drop `attending`, add `interested`" and asks interactively. A **custom migration** avoids it (and the drop,
  which would lose the users' marks):
  ```sh
  npx drizzle-kit generate --custom --name=rename_attending_to_interested   # empty .sql + snapshot
  ```
  ```sql
  -- drizzle/0004_rename_attending_to_interested.sql
  ALTER TABLE "user_event_marks" RENAME COLUMN "attending" TO "interested";
  ```
  The custom snapshot (`drizzle/meta/0004_snapshot.json`) is a copy of the previous one, still saying `attending`:
  it was edited to `interested`, so a later `db:generate` answers "No schema changes".
- **Prod**: nothing to do by hand: the container applies the `drizzle/*.sql` migrations at start
  (`scripts/migrate.mjs`, task 008).

### Checks
- tests: `src/lib/marks/*.test.ts` (artists, show filter, database functions incl. cascade on user delete),
  `parseShow`, `filtersHref` with `show`; `npm test` 32 files / 177 tests ✅
- `npm run typecheck` ✅ · `npm run lint` ✅ · `npm run build` ✅
- by hand with a test user (logged in through Mailpit), on the production build: counts per filter (new 863 / all
  864 / seen 1 / liked 3), overlay buttons pressed from the database, the 4 actions saving, pop-up only when logged
  in, "why log in" text on the login page; the test user was deleted afterwards
