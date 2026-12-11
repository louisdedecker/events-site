# 035 - ✅ - website - preview artist music

Status: **built ✅ · decisions complete ✅**

Source: [`docs/artist-audio-previews.md`](../../../artist-audio-previews.md) (feature spec: Deezer widget →
iTunes clips → YouTube link, full route and component code).

## Why
The red **▶ Play** button on a concert card opened a **YouTube search** for the event title in a new tab: the user
left the site and landed on a search page, not on a song.

Now the button is **▶ Preview**, and a tap **opens the preview**: the artist's top tracks, playable on our site.

## Decisions
The defaults below were chosen by Claude Code when the task was executed (2026-12-10), from the source spec; they
can be revised.
1. **Where the preview opens:** a pop-up (native `<dialog>`) over the list, like the event details overlay (task
   014), **80% of the screen height** (Louis, 2026-12-11). Top to bottom (Louis, 2026-12-11): ×, the **event's card**
   (decision 8), then Deezer (or the iTunes clips), then the YouTube link; the Deezer player
   grows to fill the space left. Closing it (×, Escape, tap on the backdrop) stops the music.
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
8. **The event's card in the pop-up** (Louis, 2026-12-11): the same `EventCard` as in the list, with `inPreview`:
   its thumbs, heart, eye and event link work and are synced with the list (shared marks state, task 028); no ▶
   button, not grayed out when seen, and its title doesn't open the details (the user is already looking at it).
9. **Showing an event in the pop-up marks it as seen** (Louis, 2026-12-11): the user looked at it, also when they
   reach it with the arrows. Logged in only (logged out: nothing, no trip to the login page); an event already seen
   stays as it is. The card in the list grays out behind the pop-up.
10. **Task 029 dropped:** task 035 replaces it. Task 029 planned the same need with one snippet playing on the card
   (▶ becomes ⏸); the pop-up of task 035 covers it, so task 029 was deleted (2026-12-11).
11. **Arrows to the previous / next event** (Louis, 2026-12-11): big round ‹ › buttons **outside** the pop-up, close
   to its left / right border, vertically centred (on a phone, with no room outside: half over the pop-up's border);
   no counter. Also the ← → keys, except in an iTunes player where they seek. They go through the events of the page
   in list order; past the last / first one they **load the next / previous page** of the list behind the pop-up and
   go on with its first / last event (Louis, 2026-12-11). With "new events" (logged in), the events seen in the
   pop-up leave the list, so "next" renders the **same** page number again. Hidden only at the very start / end.
12. **Every event has a preview** (Louis, 2026-12-11): not only concerts (a comedian has tracks too, and the
   YouTube link always helps). A **tap anywhere on a card** opens its preview.
13. **ⓘ "More info" icon** on the card (Louis, 2026-12-11), under "Event link", right of the eye: opens the event details
   (the overlay of task 014), which a tap on the card no longer does; the title opens them too. No "More info"
   button in the buttons column. In the pop-up's card, ⓘ closes the pop-up first.
14. **No "no preview found" text** (Louis, 2026-12-11): when nothing is found, the pop-up only shows the YouTube
   search link.

## How it was built

### Files
| file | what |
|---|---|
| `src/lib/previews/artist-audio.ts` | `norm`, `pickDeezerArtist`, `itunesSongs`, `tryDeezer`, `tryItunes`, `findArtistAudio` (the chain) |
| `src/lib/previews/cached-json.ts` | `cachedJson(url, life)`: the upstream calls, `"use cache"` |
| `src/app/api/artist-audio/route.ts` | `GET /api/artist-audio?name=…`: checks `name`, rate limit, calls the chain |
| `src/components/artist-preview.tsx` | `PreviewProvider` (the one `<dialog>` of the list: arrows, card, Deezer / iTunes / YouTube), `PreviewButton` (▶ on the card), `YoutubeIcon` |
| `src/components/event-card.tsx` | `PreviewButton` instead of the YouTube link (`youtubeSearchUrl` moved to the previews lib); `inPreview` (the card in the pop-up); `eventPreviewItem` |
| `src/app/[locale]/events/page.tsx` | `<PreviewProvider>` around the list, with the page's events and the previous / next page URLs |
| `src/components/event-card-opener.tsx` | a tap on the card opens the preview (`usePreview`); `MoreInfoButton` (ⓘ) |
| `src/components/marks/mark-buttons.tsx`, `marks-context.tsx` | `useMarkSeen` (decision 9) on top of `useEventMarks` (read / set any event's mark) |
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

### 3. One pop-up for the list, the ▶ buttons open it (`"use client"`)
The arrows need the pop-up to know the **other** events of the page, so there is one pop-up for the whole list,
not one per card. `page.tsx` wraps the list in `<PreviewProvider items={…}>`: the page's events in list order,
each with its card already rendered by the server (`eventPreviewItem`, event-card.tsx). The ▶ button of a card is a
small Client Component that reads `open(eventId)` from a React context:
```tsx
// page.tsx (Server Component): the cards for the pop-up are built on the server, passed as props
<PreviewProvider items={events.map((e) => eventPreviewItem({ event: e, language, loggedIn, marks }))} prevHref={…} nextHref={…}>
  <ul>{events.map((e) => <EventCard … />)}</ul>
</PreviewProvider>

// event-card.tsx: a Server Component can be passed to a Client Component as a prop (a ReactNode)
card: <EventCard event={event} language={language} loggedIn={loggedIn} marks={marks} inPreview />
```
- a Client Component can't import a Server Component, but it can **receive** one already rendered, as a prop: that
  is how the pop-up shows the real `EventCard` without copying its markup (CLAUDE.md: one card component)
- cost: each card is in the page's data twice (the list + the pop-up copy), only its HTML once (the
  pop-up's content is rendered only while it is open)
- nothing is fetched for the events nobody opens; the answers are kept per artist. The lookup (and "mark as seen")
  runs in an effect on the event shown, not in the click handlers: after "next" on the last event, the event to
  show is only known once the next page has arrived from the server
- crossing a page: the arrow does `router.push(nextHref)` in a transition and remembers "show the first event";
  when the new `items` arrive, the provider picks it **while rendering** (React's way to adjust state to new props,
  not an effect that sets state):
  ```tsx
  const [seenItems, setSeenItems] = useState(items);
  if (items !== seenItems) {            // the server sent another page
    setSeenItems(items);
    if (goingTo) { setGoingTo(null); setShown(items[goingTo === "first" ? 0 : items.length - 1]); }
  }
  ```
  The provider stays mounted during the navigation (same route, only the query string changes), so the
  `<dialog>` stays open. It keeps the **item** shown, not its index: while the page loads, the old event stays on
  screen
- the arrows sit outside the white box: the `<dialog>` itself is transparent and doesn't clip (`overflow-visible`),
  the white box is a div inside it, and the arrows are `absolute` children of the dialog pushed out with
  `-left-4 -translate-x-full` (16px + their own width to the left)
- the content is rendered only while an event is shown (`shown !== null`), and keyed by the event id: closing or
  going to another event **unmounts** the Deezer iframe and the `<audio>` elements, which is what stops the music
- the pop-up is no longer inside a card, so a tap in it can't reach the card's "open the details" handler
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
| `preview` (was `play`) | the ▶ Preview button on the card; a tap on the card (data `place: card`) | event, venue / place |
| `event-open` (data `place`) | the ⓘ icon, on the card or in the pop-up | event, place (`card` / `preview`) |
| `preview-source` | the route answered | source (`deezer` / `itunes` / `youtube`) |
| `seen` (data `via: preview`) | an event shown in the pop-up was marked as seen (decision 9) | event, on, loggedIn, via |
| `like-artist` / `dislike-artist`, `interested`, `seen` | the card's buttons in the pop-up (task 028) | as on the card |
| `preview-clip` | an iTunes clip starts playing | – |
| `apple-music-link` | "Listen on Apple Music" | – |
| `youtube-link` | the YouTube link in the pop-up | source (`deezer` / `itunes` / `youtube` / `error`) |
| `preview-prev` / `preview-next` | the big ‹ › arrows (and ← → keys) | event (the one shown next), or page (`previous` / `next`) when crossing a page |
| `event-link` (data `place: preview`) | the card's "Event link" in the pop-up | event, venue, place |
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
- ✅ the event's card on top of the pop-up; showing an event marks it as seen (logged in); ‹ › arrows through the
  page's events, crossing to the next / previous page; a preview on every event, a tap on the card opens it;
  ⓘ icon for the details
- ✅ translations EN / FR / NL
- ✅ `docs/api-endpoints.md` documents the route
- ✅ `website-specs.md` (event card + status), `api-specs.md` and `mobile-app-specs.md` updated
- ✅ acceptance criteria of the source spec (§6) checked
