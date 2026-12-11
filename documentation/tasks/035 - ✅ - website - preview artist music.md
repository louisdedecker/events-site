# 035 - ✅ - website - preview artist music

Status: **built ✅ · decisions complete ✅**

Source: [`documentation/artist-audio-previews.md`](../artist-audio-previews.md) (feature spec: Deezer widget →
iTunes clips → YouTube link, full route and component code).

## Why
The red **▶ Play** button on a concert card opened a **YouTube search** for the event title in a new tab: the user
left the site and landed on a search page, not on a song.

Now the button is **▶ Preview**, and a tap **opens the preview**: the artist's top tracks, playable on our site.

## Decisions
The defaults below were chosen by Claude Code when the task was executed (2026-12-10), from the source spec; they
can be revised.
1. **Where the preview opens:** a pop-up (native `<dialog>`) over the list, like the event details overlay (task
   014), **80% of the screen height** (Louis, 2026-12-11): the Deezer player grows to fill it. Closing it (×,
   Escape, tap on the backdrop) stops the music.
2. **Deezer player loads straight away** (Louis, 2026-12-11): no consent step, the widget loads as soon as the
   pop-up opens, so one tap on ▶ Preview is enough. Known trade-off: the widget sets Deezer's cookies without asking,
   which the EU / Belgian cookie rules require consent for.
3. **Artist:** the card's artist (the headliner, else the first participant: `cardArtist`, task 028), else the event
   title. Only that one artist, even when the event has several.
4. **Labels:** EN "Preview", FR "Aperçu", NL "Preview".
5. **Matching:** exact after normalising, with look-alike letters folded (see "What we learned").
6. **Rate limit:** 30 lookups / minute per IP on the route (an open route that spends Deezer's / iTunes' quota).
7. **YouTube icon:** the "More on YouTube" / "Search on YouTube" link shows YouTube's logo (inline SVG, no request
   to YouTube) (Louis, 2026-12-11).
8. **Marks in the pop-up** (Louis, 2026-12-11): right of the artist name, the card's thumbs up / down (the artist;
   only when it is a real artist, not the event title) and the heart (interested). They are the same components as
   on the card (`ArtistThumbs`, `InterestedButton`, task 028) and read the same shared state, so a tap in the pop-up
   updates the card at once.
9. **Opening the pop-up marks the event as seen** (Louis, 2026-12-11): the user looked at it. Logged in only
   (logged out: nothing, no trip to the login page); an event already seen stays as it is. The card grays out
   behind the pop-up; the pop-up itself (browser top layer) is not grayed.
10. **Task 029 dropped:** task 035 replaces it. Task 029 planned the same need with one snippet playing on the card
   (▶ becomes ⏸); the pop-up of task 035 covers it, so task 029 was deleted (2026-12-11).

## How it was built

### Files
| file | what |
|---|---|
| `src/lib/previews/artist-audio.ts` | `norm`, `pickDeezerArtist`, `itunesSongs`, `tryDeezer`, `tryItunes`, `findArtistAudio` (the chain) |
| `src/lib/previews/cached-json.ts` | `cachedJson(url, life)`: the upstream calls, `"use cache"` |
| `src/app/api/artist-audio/route.ts` | `GET /api/artist-audio?name=…`: checks `name`, rate limit, calls the chain |
| `src/components/artist-preview.tsx` | the ▶ Preview button + the `<dialog>` (Deezer / iTunes / YouTube), `YoutubeIcon` |
| `src/components/event-card.tsx` | uses `ArtistPreview` instead of the YouTube link (`youtubeSearchUrl` moved to the previews lib); passes it the marks |
| `src/components/marks/mark-buttons.tsx` | `useMarkSeenOnOpen`: marks the event as seen when the pop-up opens (decision 9) |
| `translations/{en,fr,nl}.json` | `card.preview`, `card.previewLabel`, the `preview.*` strings (`card.play*` removed) |

### 1. The chain: `findArtistAudio(name, getJson)`
Each source returns its answer, or `null` when it finds nothing. A source that **throws** (quota, network) counts
as "nothing" too, and the next one is tried:
```ts
for (const source of [tryDeezer, tryItunes]) {
  try {
    const found = await source(name, getJson);
    if (found) return { ...found, youtubeSearchUrl: youtube };
  } catch (err) {
    console.warn(`[artist-audio] ${source.name} failed for "${name}"`, err);
  }
}
return { source: "youtube", artist: name, youtubeSearchUrl: youtube };
```
`getJson` is an **argument**: the route passes the cached fetch, the tests pass a fake that answers per URL. The
logic can be tested without the network and without Next.js.

### 2. Caching with Cache Components
The source spec caches with `fetch(url, { next: { revalidate } })`. This project runs Next 16 with
`cacheComponents: true`, where caching is done by **`"use cache"`** functions (like `getEvents`, task 033). So:
```ts
export async function cachedJson(url: string, life: "days" | "weeks"): Promise<unknown> {
  "use cache";                       // the result is kept, keyed by the arguments (url + life)
  if (life === "days") cacheLife("days");
  else cacheLife("weeks");
  const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).host}`);
  const json = (await res.json()) as { error?: unknown };
  if (json?.error) throw new Error(/* Deezer's quota error: HTTP 200 + { error: { code: 4 } } */);
  return json;
}
```
- name → artist lookups: `"weeks"` (refreshed after 1 week); an artist's iTunes songs: `"days"`
- errors are **thrown**, not returned: a failed call is not stored, so the next tap tries again instead of serving
  "nothing found" for a week
- `cacheLife("days")` and not `cacheLife(life)`: its TypeScript types only accept the preset names as literals

### 3. The button and the pop-up (`"use client"`)
- the lookup runs **in the click handler**, not in a `useEffect`: nothing is fetched for the 25 cards nobody taps
  (rule `rerender-move-effect-to-event` of the React best-practices skill). The answer is kept in state: opening
  the same preview again doesn't ask the server again
- the `<dialog>` stays **inside** the card's buttons column (`data-card-actions`): the card's click handler ignores
  taps there, so a tap in the pop-up doesn't open the event details. (With a React portal, the click would still
  bubble to the card through the React tree.)
- the content is rendered only while the dialog is open (`open && <PreviewContent …/>`): closing **unmounts** the
  Deezer iframe and the `<audio>` elements, which is what stops the music
- iTunes: `<audio controls preload="none">`, nothing is downloaded before the tap; a ref remembers the clip playing
  and `onPlay` pauses it when another starts (one at a time)

### What we learned
- **"KoЯn":** Deezer writes Korn with a Cyrillic **Я**. NFD (which splits "è" into "e" + accent) doesn't touch it, so
  "KoЯn" became "kon" ≠ "korn", and the exact match picked a 108-fan homonym called "Korn" (id 240940521) instead of
  the real one (id 1327, 2.6 M fans). Fix: a small map of look-alike letters (`я→r`, `ø→o`, `æ→ae`, `ß→ss`, …) in
  `norm`, with a test using Deezer's real answer. Found by calling the route with real names, not by the unit tests.
- **Dev server:** `/events` in `npm run dev` reloads in a loop with an existing error, unrelated to this task:
  `new Date()` while prerendering (`todayInBelgium`, `src/lib/events/date-range.ts:13`). The production build
  (`npm run build && npx next start`) works; the browser checks of this task ran on it.

### Checked (2026-12-10)
- route, live: Korn → Deezer "KoЯn" 1327; MØ, Sigur Rós, Stromae, "Unsafe Space Garden" → Deezer; `zzqxqzz` →
  youtube; empty name → 400; iTunes path live (Stromae: songs with clips and BE Apple Music links)
- browser (Playwright, production build): the pop-up opens without opening the details; Escape closes and removes
  the iframe; iTunes list (route mocked with real iTunes data) in FR: one clip at a time, credits and links shown
- 2026-12-11, after decisions 1, 2, 7: the Deezer widget loads on the first tap (no consent button); pop-up 720 px
  high in a 900 px window, 640 px in an 800 px phone, the player fills it; YouTube icon on the link
- 2026-12-11, after decisions 8, 9 (dev server, a test user logged in through Mailpit, deleted afterwards): opening
  the pop-up set the card's eye to seen and saved `seen = true` in `user_event_marks`; the heart tapped in the
  pop-up turned the card's heart on too, and off again

### Analytics (Umami)
| event | where | data |
|---|---|---|
| `preview` (was `play`) | the ▶ Preview button on the card | event, venue |
| `preview-source` | the route answered | source (`deezer` / `itunes` / `youtube`) |
| `seen` (data `via: preview`) | the pop-up opened and marked the event as seen (decision 9) | event, on, loggedIn, via |
| `like-artist` / `dislike-artist`, `interested` | the thumbs and heart in the pop-up (same as on the card, task 028) | as on the card |
| `preview-clip` | an iTunes clip starts playing | – |
| `apple-music-link` | "Listen on Apple Music" | – |
| `youtube-link` | the YouTube link in the pop-up | source (`deezer` / `itunes` / `youtube` / `error`) |
| `preview-close` | × or tap on the backdrop | – |

### Mobile app (later)
The same route serves the React Native app (source spec §5: `react-native-webview` for Deezer, `expo-audio` for the
clips), noted in `mobile-app-specs.md`.

## Done when
- ✅ open questions answered and written here as decisions
- ✅ `GET /api/artist-audio` with the Deezer → iTunes → YouTube chain and server-side caching
- ✅ the card's Play button is now **Preview** and opens the preview on tap
- ✅ Deezer widget on open; iTunes credits + Apple Music links; one clip at a time; no autoplay
- ✅ no wrong artist: exact match only (look-alike letters folded), otherwise the YouTube link
- ✅ unit tests: `norm`, `pickDeezerArtist`, `itunesSongs`, the chain with a fake `getJson` (match, no match, Deezer
  error), the route (400, answer + `Cache-Control`)
- ✅ analytics events above; `play` removed
- ✅ thumbs + heart right of the artist name in the pop-up; opening it marks the event as seen (logged in)
- ✅ translations EN / FR / NL
- ✅ `documentation/api-endpoints.md` documents the route
- ✅ `website-specs.md` (event card + status), `api-specs.md` and `mobile-app-specs.md` updated
- ✅ acceptance criteria of the source spec (§6) checked
