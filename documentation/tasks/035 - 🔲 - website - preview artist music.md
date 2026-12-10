# 035 - 🔲 - website - preview artist music

Status: **built ✅ · one open question (task 029) 🔲**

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
   014). Closing it (×, Escape, tap on the backdrop) stops the music.
2. **Deezer cookies:** click-to-load. The pop-up says that Deezer's player sets cookies; the widget loads only after
   a tap on "Load the Deezer player". That consent holds for that card until the page reloads.
3. **Artist:** the card's artist (the headliner, else the first participant: `cardArtist`, task 028), else the event
   title. Only that one artist, even when the event has several.
4. **Labels:** EN "Preview", FR "Aperçu", NL "Preview".
5. **Matching:** exact after normalising, with look-alike letters folded (see "What we learned").
6. **Rate limit:** 30 lookups / minute per IP on the route (an open route that spends Deezer's / iTunes' quota).

## Open questions 🔲
1. Task 029 ("play a short preview of the artist") plans the same feature with another design (one snippet playing
   on the card). Does task 035 replace it (delete 029), or do both stay?

## How it was built

### Files
| file | what |
|---|---|
| `src/lib/previews/artist-audio.ts` | `norm`, `pickDeezerArtist`, `itunesSongs`, `tryDeezer`, `tryItunes`, `findArtistAudio` (the chain) |
| `src/lib/previews/cached-json.ts` | `cachedJson(url, life)`: the upstream calls, `"use cache"` |
| `src/app/api/artist-audio/route.ts` | `GET /api/artist-audio?name=…`: checks `name`, rate limit, calls the chain |
| `src/components/artist-preview.tsx` | the ▶ Preview button + the `<dialog>` (Deezer / iTunes / YouTube) |
| `src/components/event-card.tsx` | uses `ArtistPreview` instead of the YouTube link (`youtubeSearchUrl` moved to the previews lib) |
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
- browser (Playwright, production build): the pop-up opens without opening the details; no iframe before the
  consent tap; Deezer widget after it; Escape closes and removes the iframe; iTunes list (route mocked with real
  iTunes data) in FR: one clip at a time, credits and links shown

### Analytics (Umami)
| event | where | data |
|---|---|---|
| `preview` (was `play`) | the ▶ Preview button on the card | event, venue |
| `preview-source` | the route answered | source (`deezer` / `itunes` / `youtube`) |
| `deezer-load` | "Load the Deezer player" | – |
| `preview-clip` | an iTunes clip starts playing | – |
| `apple-music-link` | "Listen on Apple Music" | – |
| `youtube-link` | the YouTube link in the pop-up | source (`deezer` / `itunes` / `youtube` / `error`) |
| `preview-close` | × or tap on the backdrop | – |

### Mobile app (later)
The same route serves the React Native app (source spec §5: `react-native-webview` for Deezer, `expo-audio` for the
clips), noted in `mobile-app-specs.md`.

## Done when
- 🔲 open questions answered and written here as decisions (task 029 left)
- ✅ `GET /api/artist-audio` with the Deezer → iTunes → YouTube chain and server-side caching
- ✅ the card's Play button is now **Preview** and opens the preview on tap
- ✅ Deezer widget behind consent; iTunes credits + Apple Music links; one clip at a time; no autoplay
- ✅ no wrong artist: exact match only (look-alike letters folded), otherwise the YouTube link
- ✅ unit tests: `norm`, `pickDeezerArtist`, `itunesSongs`, the chain with a fake `getJson` (match, no match, Deezer
  error), the route (400, answer + `Cache-Control`)
- ✅ analytics events above; `play` removed
- ✅ translations EN / FR / NL
- ✅ `documentation/api-endpoints.md` documents the route
- ✅ `website-specs.md` (event card + status), `api-specs.md` and `mobile-app-specs.md` updated
- ✅ acceptance criteria of the source spec (§6) checked
