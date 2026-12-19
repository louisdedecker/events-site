# Feature 004: your artists · tasks

Input: [specs.md](specs.md). Part: website. No new library.

How it works, from the paste to the filter:
1. `profile/your-artists.tsx` (Client Component) sends the text as pasted to a **Server Action** (`profile/actions.ts`)
2. `parseArtistNames` (`src/lib/your-artists/names.ts`) takes the names out of it and cleans them:
   `"Angèle".normalize("NFD")` splits "è" into "e" + an accent character, which a regex then removes
3. `addYourArtists` (`your-artists.ts`) writes them in two queries, in one transaction:
   ```sql
   INSERT INTO artists (name) VALUES ('angele'), ('korn') ON CONFLICT DO NOTHING;   -- known names: nothing happens
   INSERT INTO user_artists (user_id, artist_id)
     SELECT '<user>', id FROM artists WHERE name IN ('angele', 'korn') ON CONFLICT DO NOTHING;
   ```
   This is a **many-to-many** relation: a user has many artists, an artist has many users, so a table in between
   holds the pairs
4. `getMarks` reads the list with the other marks; `filterByShow` keeps the events with one of those artists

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
  - 🔲 paste your own real list and check that the events are the ones you expect
