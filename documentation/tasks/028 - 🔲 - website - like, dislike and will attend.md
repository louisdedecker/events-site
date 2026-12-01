# 028 - 🔲 - website - like, dislike and will attend

Status: **planned, open questions being answered** 🔲

## Why
`documentation/specs/website-specs.md` ("Authenticated users"): a logged-in user gets three extra buttons on every
event, **like**, **dislike** and **will attend**, stored in the database, and a filter to see the events they
marked. Task 013 built the login (`users`, Better Auth sessions); this task builds the buttons on top of it.

## High-level overview
1. **Database:** one new table that links a user to an event, with their reaction (like / dislike) and whether they
   will attend. A Drizzle migration creates it.
2. **Logic in `src/lib/reactions/`:** plain functions (`setReaction`, `getReactions`…) that take a `userId`. The
   website calls them now; the REST API for the mobile app and the MCP v2 tools call the same functions later
   (task 013, "Web first, mobile later").
3. **Buttons on the event card** (`src/components/event-card.tsx`): a small client component that calls a
   **Server Action**, which checks the session and calls the `src/lib` function.
4. **The list query** (`src/lib/events/query.ts`) joins the table for the logged-in user, so each card knows its
   state, and dislikes / the new filter act on the list.
5. **New filter** in the filter bar, in the URL like the other filters (`?mine=liked`…).
6. **Docs:** `documentation/database/schema.md`, `website-specs.md` (status), translations EN/FR/NL.

## Things already known
- Events are **upserted** by the import (`src/lib/import/import-events.ts`, `onConflictDoUpdate`), never deleted:
  a reaction keeps pointing to its event across imports. The foreign key still gets `onDelete: "cascade"`, for
  the day old events are cleaned up.
- When the user is deleted (GDPR, later task), their reactions go with them (`onDelete: "cascade"` on `user_id`).
- Task 004 mentioned two tables (`event_reactions` + `event_attendance`), task 013 one (`user_event_reactions`):
  this task picks one (see Decisions).

## Sketch (to adapt once the decisions are made)

### Table
```ts
// src/db/schema.ts
export const reactionEnum = pgEnum("reaction", ["like", "dislike"]);

export const userEventReactions = pgTable(
  "user_event_reactions",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    eventId: text("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    reaction: reactionEnum("reaction"),               // null = neither liked nor disliked
    attending: boolean("attending").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.eventId] })], // one row per user per event
);
```
The **composite primary key** `(user_id, event_id)` makes "one row per user and event" a rule of the database:
clicking twice can't create two rows, and an upsert (`INSERT … ON CONFLICT DO UPDATE`) sets the new state.

### Logic
```ts
// src/lib/reactions/set-reaction.ts
export async function setReaction(userId: string, eventId: string, reaction: "like" | "dislike" | null) {
  await db
    .insert(userEventReactions)
    .values({ userId, eventId, reaction })
    .onConflictDoUpdate({
      target: [userEventReactions.userId, userEventReactions.eventId],
      set: { reaction, updatedAt: new Date() },
    });
}
```

### Server Action (the website's entry point)
```ts
// src/app/[locale]/events/actions.ts
"use server";
export async function reactAction(eventId: string, reaction: "like" | "dislike" | null) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("not logged in");      // never trust the client: check on the server
  await setReaction(session.user.id, eventId, reaction);
  revalidatePath("/[locale]/events", "page");
}
```

### Button (client component, optimistic)
```tsx
"use client";
export function ReactionButtons({ eventId, initial }: { eventId: string; initial: State }) {
  const [state, setOptimistic] = useOptimistic(initial);  // the button changes at once, the server follows
  // onClick → startTransition(() => { setOptimistic(next); reactAction(eventId, next.reaction); })
}
```

## Decisions
(filled in from the answers to the open questions)

## Open questions 🔲
1. Data model: can **like** and **dislike** both be set at once, and is **will attend** independent of them?
2. What does **dislike** do to the card in the list: hide it, or gray it out?
3. The **new filter**: which choices, and what is the default?
4. **Logged-out** visitors: hide the buttons, or show them and send to the login page on click?
5. **Profile page**: list the liked / attending events there in this task, or later?
6. **REST endpoints** (`/api/me/reactions`) for the mobile app: in this task, or with the mobile app?
7. **Look** of the buttons: icons only, icons + text, where on the card?

## Steps
🔲 filled in once the decisions are made
