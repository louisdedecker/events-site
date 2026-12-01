# 029 - 🔲 - website - play a short preview of the artist

Status: **planned, open questions being answered** 🔲

## Why
Today the ▶ Play button on a concert card (`src/components/event-card.tsx`) opens a **YouTube search** for the
event title in a new tab. The user leaves the site, and lands on a search page instead of on a song.
Goal (`documentation/specs/website-specs.md`, "event card"): tap ▶ and **hear a short snippet of the artist's top
song right on the card**, without leaving the list.

## High-level overview
1. **Who is the artist?** Take the first participant of the event (`sessions[].participants[0].name`), else the
   event title. 660 of the 799 current concerts have participants (dev database, 2026-12-01).
2. **Find a preview** with a free music API, on the **server** (a Next.js route), only when the user taps ▶
   (not when the list loads: 100 cards = 100 API calls).
3. **Remember the result** so each artist is looked up only once.
4. **Play it in the browser** with a plain HTML `<audio>` element: ▶ becomes ⏸, one card plays at a time, the
   snippet stops by itself after 30 s.
5. **No match found:** fall back to what exists today (YouTube search).

## Which API? (research, 2026-12-01)
| solution | key needed | preview | verdict |
|---|---|---|---|
| **Deezer API** (`api.deezer.com`) | no | 30 s MP3 of any track; `/artist/{id}/top` gives the top songs | ✅ best fit: has "top song of an artist" built in. Preview URLs are **signed and expire after a few hours**: store the track id, not the URL |
| **iTunes Search API** (`itunes.apple.com/search`) | no | 30 s AAC (`previewUrl`), URL does not expire | ✅ good fallback; no "top songs" endpoint (the first search hit is usually a hit song); ~20 calls / minute limit |
| Spotify Web API | yes (OAuth app) | `preview_url` is **null for new apps** since Nov 2024 | ❌ |
| YouTube IFrame player + Data API | yes | full video, but a search costs 100 of the 10 000 daily quota units → ~100 searches / day | ❌ too limited |
| SoundCloud API | registration closed | – | ❌ |

Tested from the Mac:
```bash
curl "https://api.deezer.com/search/artist?q=Lorde&limit=1"     # → id 4448485, name "Lorde"
curl "https://api.deezer.com/artist/4448485/top?limit=1"        # → "Royals", preview: https://cdnt-preview.dzcdn.net/…mp3?hdnea=exp=…
curl "https://itunes.apple.com/search?term=Lorde&entity=song&limit=1"   # → "Royals", previewUrl: https://audio-ssl.itunes.apple.com/…
```

### Example: iTunes Search API, the simplest version
Apple's public endpoint needs no key and returns a short audio file (`previewUrl`) for a search by artist name:
```
https://itunes.apple.com/search?term=ARTIST_NAME&media=music&entity=song&limit=5
```
```js
async function playArtistPreview(artistName) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(artistName)}&media=music&entity=song&limit=1`;
  const res = await fetch(url);
  const data = await res.json();

  if (data.results.length > 0 && data.results[0].previewUrl) {
    const audio = new Audio(data.results[0].previewUrl);
    audio.play();
  }
}
```
Apple limits the number of requests per minute, and its terms ask you to credit the source and link to the store
when you play previews.

This example runs in the browser and plays the first result, whatever artist it belongs to. In this project it
would change in two ways:
- **Check the artist:** keep a result only when `results[i].artistName` matches the name we searched for (see below).
  That is why the URL asks for `limit=5` and not `limit=1`.
- **Call from the server, with a cache:** every visitor's tap would otherwise count against Apple's per-minute limit.

### The hard part: matching the right artist
Search APIs always return *something*. "Jazz Night" or "Gelukkig Zijn Sessie @ GC Het Huys" would play a random
song. Rule: accept a result only when the artist name **matches exactly** after normalising (lower case, no
accents, no punctuation); otherwise "no preview". Event titles like "Unsafe Space Garden + Bubba @Super Fourchette"
are why the participant name is tried first.

## Sketch (to adapt once the decisions are made)

### 1. Server: `src/lib/previews/find-preview.ts`
```ts
const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Deezer: artist name → id of its top track, or null when no artist matches exactly. */
export async function findTopTrack(artist: string): Promise<number | null> {
  const res = await fetch(`https://api.deezer.com/search/artist?q=${encodeURIComponent(artist)}&limit=5`);
  const { data } = await res.json();
  const match = data?.find((a: { name: string }) => norm(a.name) === norm(artist));
  if (!match) return null;
  const top = await (await fetch(`https://api.deezer.com/artist/${match.id}/top?limit=1`)).json();
  return top.data?.[0]?.id ?? null;
}
```

### 2. Route: `GET /api/events/{id}/preview`
```ts
// src/app/api/events/[id]/preview/route.ts
// 1. load the event → artist name   2. cache hit? (table artist_previews)   3. else findTopTrack() + store
// 4. fetch a fresh preview URL for the track (Deezer URLs expire), return it
return Response.json({ artist: "Lorde", track: "Royals", preview: "https://cdnt-preview.dzcdn.net/…" });
// no match → 404 { error: "no_preview" } → the card falls back to YouTube
```

### 3. Cache table (only if decided: see questions)
```ts
export const artistPreviews = pgTable("artist_previews", {
  artist: text("artist").primaryKey(),          // normalised name
  deezerTrackId: bigint("deezer_track_id", { mode: "number" }), // null = looked up, nothing found
  checkedAt: timestamp("checked_at", { withTimezone: true }).notNull().defaultNow(),
});
```

### 4. Client button: `src/components/play-preview-button.tsx` (`"use client"`)
```tsx
// one shared <audio> for the whole page, so starting a card stops the previous one
const audio = useRef<HTMLAudioElement | null>(null);
async function onClick() {
  const res = await fetch(`/api/events/${encodeURIComponent(id)}/preview`);
  if (!res.ok) return window.open(youtubeSearchUrl(title), "_blank");
  const { preview } = await res.json();
  player.play(preview);        // ▶ → ⏸, stops by itself when the 30 s snippet ends
}
```
Browsers allow `audio.play()` only after a user gesture: a tap on ▶ is one, so this works on iOS too.

## Open questions 🔲
1. Which API: Deezer only, Deezer then iTunes as fallback, or iTunes only?
2. On the card: ▶ toggles ▶/⏸ in place, or a small player bar at the bottom of the page (artist · song · ⏸)?
3. No preview found: fall back to the YouTube search (today's behaviour), or hide/disable ▶?
4. Remember lookups: in a database table (survives restarts, shared by all users) or only in memory?
5. Credit the source (e.g. "Preview by Deezer" with a link to the song), as the API terms ask?

## Done when
- 🔲 open questions answered and written here as decisions
- 🔲 tapping ▶ on a concert plays a snippet of the artist on the card
- 🔲 no wrong artist: no exact match → fallback
- 🔲 `documentation/api-endpoints.md` documents the new route
- 🔲 `documentation/database/schema.md` (if a table is added)
- 🔲 translations EN/FR/NL for the new labels
- 🔲 unit tests for the name matching (`norm`, `findTopTrack` with a mocked `fetch`)
- 🔲 `website-specs.md` status updated
