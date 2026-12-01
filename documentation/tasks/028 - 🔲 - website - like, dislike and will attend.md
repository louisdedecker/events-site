# 028 - 🔲 - website - like, dislike and will attend

Status: **decisions made, not built** 🔲

## Why
`documentation/specs/website-specs.md` ("Authenticated users"): a logged-in user marks events as **seen** or
**will attend**, and **likes / dislikes artists**, stored in the database, with a filter to hide or show the events
they marked. Task 013 built the login (`users`, Better Auth sessions); this task builds the buttons on top of it.

## High-level overview
1. **Database:** two new tables (a Drizzle migration creates them):
   - `user_event_marks`: per user and **event**, `seen` and `attending`
   - `user_artist_reactions`: per user and **artist** (participant name), `like` or `dislike`
2. **Logic in `src/lib/marks/`:** plain functions (`setSeen`, `setAttending`, `setArtistReaction`,
   `markPageSeen`…) that take a `userId`. The website calls them now; the REST API for the mobile app and the
   MCP v2 tools call the same functions later (task 013, "Web first, mobile later").
3. **Buttons** on the event card (`src/components/event-card.tsx`) and in the detail overlay
   (`src/components/event-details.tsx`): small client components that call **Server Actions**, which check the
   session and call the `src/lib` functions. Logged out, the buttons are links to the login page.
4. **The list query** (`src/lib/events/query.ts`) joins the two tables for the logged-in user, so each card knows
   its state, and the new filter acts on the list.
5. **New filter** "show" in the filter bar, in the URL like the other filters (`?show=seen`…), logged-in only.
6. **"Next" pop-up** in the pagination (logged-in only): "mark all the events of this page as seen?".
7. **Login page text** (why log in) and every new label, translated EN / FR / NL.
8. **Docs:** `documentation/database/schema.md`, `website-specs.md` (status), this task.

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
    attending: boolean("attending").notNull().default(false),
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

// src/lib/marks/mark-page-seen.ts: the "Next" pop-up's "yes", in one query
export async function markPageSeen(userId: string, eventIds: string[]) {
  await db.insert(userEventMarks)
    .values(eventIds.map((eventId) => ({ userId, eventId, seen: true })))
    .onConflictDoUpdate({
      target: [userEventMarks.userId, userEventMarks.eventId],
      set: { seen: true, updatedAt: new Date() },
      setWhere: eq(userEventMarks.attending, false), // decision 6: "will attend" events are skipped
    });
}
```

### The filter in the list query
```sql
-- show=new (default): events with no "seen" mark for this user
NOT EXISTS (SELECT 1 FROM user_event_marks m WHERE m.event_id = e.id AND m.user_id = $user AND m.seen)

-- show=liked: an event where any participant is an artist the user liked
EXISTS (
  SELECT 1 FROM sessions s, jsonb_array_elements(s.participants) p
  JOIN user_artist_reactions r ON r.artist_key = lower(trim(p->>'name'))
  WHERE s.event_id = e.id AND r.user_id = $user AND r.reaction = 'like'
)
```
`jsonb_array_elements` turns the JSON array into rows, one per participant, so it can be joined like a table.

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
export function SeenButton({ eventId, initial }: { eventId: string; initial: boolean }) {
  const [seen, setOptimisticSeen] = useOptimistic(initial); // the button changes at once, the server follows
  // onClick → startTransition(async () => { setOptimisticSeen(!seen); await setSeenAction(eventId, !seen); })
}
```

## Decisions
1. **Two kinds of marks** (2026-12-01, new concept): "like" / "dislike" are about the **artist**, "seen" and "will
   attend" are about the **event**.
2. **"Seen"** button, per event, on the right of the event card: a toggle; a seen event is hidden from the list
   (with the right filter).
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
   - events without participants get no thumbs (only "seen" and "will attend")
   - one or the other, never both; the tapped button is highlighted, tapping it again clears it
   - liking or disliking does nothing else for now (later: tell the user when a liked artist is in town); a
     dislike does **not** mark the event as seen
4. **"Will attend"**, per event: a toggle, independent of the others; on tap the button turns **green** and is saved
   in the database, tap again to turn it off.
5. **New filter** (a dropdown in the filter bar, only shown to logged-in users; in the URL like the other filters,
   the default is the plain URL):
   - **new events** (default): every event the user hasn't marked seen
   - **all**: seen ones included, grayed out
   - **seen**
   - **will attend**
   - **liked artists**: events where any participant is an artist the user liked
   - **disliked artists**: events where any participant is an artist the user disliked
6. **No "dislike all" button.** Instead, when a **logged-in** user taps **"Next"** in the pagination, a pop-up asks
   whether to **mark all the events of this page as seen**:
   - **yes** → they are marked seen, then the user sees the next events. With the "new events" filter the seen
     events leave the list, so the **same page number reloads** (going to page + 1 would skip a page of events);
     with the other filters the user goes to page + 1 as usual
   - **no** → page + 1, nothing marked
   - events marked **"will attend"** are **not** marked seen: they stay in the "new events" list
   - the pop-up shows on **every** "Next", with no "don't ask again" option (simplest)
7. **Logged-out visitors** see the **buttons** too ("seen", thumbs, "will attend"); tapping one goes to the **login
   page**, and after logging in the user lands back where they were (task 013). The tap itself is not saved. The
   new filter and the "Next" pop-up stay logged-in only.
   - the login page shows a text explaining why to log in, translated EN / FR / NL (`translations/*.json`):
     - EN: "Log in to keep track of the artists you like, the events you attend and the new events coming up."
     - FR: "Connectez-vous pour suivre les artistes que vous aimez, les événements auxquels vous assistez et les
       nouveaux événements à venir."
     - NL: "Log in om de artiesten die je leuk vindt, de evenementen waar je naartoe gaat en de nieuwe evenementen
       bij te houden."
8. **Profile page**: no list of liked / disliked artists in this task; it becomes the unplanned task
   [profile - my artists.md](profile%20-%20my%20artists.md). The marked events are reachable through the new filter.
9. **REST endpoints for the mobile app**: not in this task. They come with the mobile app (`mobile app.md`, a big
   task to sort out later), as a thin layer over the same `src/lib/marks/` functions.

## Steps
- [ ] 🔲 database: the two tables in `src/db/schema.ts`, migration generated and applied (dev), `schema.md` updated
- [ ] 🔲 `src/lib/marks/`: `setSeen`, `setAttending`, `setArtistReaction`, `markPageSeen`, `getMarks`, with tests
- [ ] 🔲 Server Actions (session checked on the server)
- [ ] 🔲 list query: marks of the logged-in user on every event, `show` filter (new / all / seen / attending /
  liked / disliked), tests
- [ ] 🔲 event card: "seen" (right, grays out the card), thumbs for the headliner (or first participant),
  "will attend" (green)
- [ ] 🔲 detail overlay: thumbs for every participant, "seen", "will attend"
- [ ] 🔲 logged out: the buttons link to the login page (back to the same page after login), login page text
- [ ] 🔲 filter bar: "show" dropdown, logged-in only
- [ ] 🔲 pagination: "Next" pop-up (logged-in only), yes → `markPageSeen`, then the same page (`show=new`) or page + 1
- [ ] 🔲 translations EN / FR / NL for every new label
- [ ] 🔲 `website-specs.md` status updated, checks pass (`npm run lint`, tests, build)
