# 035 - 🔲 - website - preview artist music

Status: **planned, open questions being answered** 🔲

Source: [`documentation/artist-audio-previews.md`](../artist-audio-previews.md) (feature spec: Deezer widget →
iTunes clips → YouTube link, full route and component code).

## Why
Today the red **▶ Play** button on a concert card (`src/components/event-card.tsx`) opens a **YouTube search** for
the event title in a new tab: the user leaves the site and lands on a search page, not on a song.

Change:
- the button is renamed **▶ Preview** (EN), and its translations in FR / NL
- **on tap it opens the preview**: the artist's top tracks, playable on our site, without leaving it

## High-level overview
1. **Who is the artist?** The headliner, or the first participant of the event, else the event title (as task 029
   found: 660 of 799 concerts have participants).
2. **One server route** `GET /api/artist-audio?name=…` resolves the artist with a **fallback chain**, all
   server-side (the web and the future mobile app only call our route):

   | order | source | what the user gets |
   |---|---|---|
   | 1 | **Deezer** (no key) | Deezer's embedded player (iframe widget) with the artist's top tracks |
   | 2 | **iTunes Search API** (no key) | our own list of ≤ 10 songs, each with a 30 s `<audio>` clip |
   | 3 | **YouTube** | a "Search on YouTube" link (today's behaviour) |

3. **Cache** the lookups server-side (`fetch(..., { next: { revalidate } })`): artist resolution 7 days, iTunes
   songs 1 day. Deezer allows ~50 requests / 5 s, iTunes ~20 / minute.
4. **The Preview button** fetches the route **on tap** (not when the list loads: 100 cards ≠ 100 lookups) and
   opens the preview (where: open question 2).

### Rules from the source spec (must follow)
- **Deezer:** audio plays **only inside Deezer's widget**. Never play Deezer's raw `preview` MP3 URLs in our own
  player; the API only turns a name into an artist id.
- **iTunes:** a **"Listen on Apple Music"** link next to each clip + the text **"Previews provided courtesy of
  iTunes"**. Never download, proxy or store audio: the browser streams `previewUrl` directly. Playback starts on a tap
  only (no autoplay).
- **Matching:** exact match after normalising (case, accents, leading "The", punctuation), so "Korn" never matches
  "Korn Tribute Band"; "Jazz Night" finds nothing → YouTube link.
- **Deezer quota errors** come back as HTTP 200 with `{ "error": { "code": 4 } }`: check the body, then fall through
  to iTunes.
- **GDPR:** the Deezer iframe sets third-party cookies → load it only after consent (open question 3).

## In more depth

### 1. Route: `src/app/api/artist-audio/route.ts`
The full code is in the source spec (§3). The shape it returns:
```ts
type ArtistAudio =
  | { source: "deezer"; artist: string; deezerArtistId: number; widgetUrl: string; youtubeSearchUrl: string }
  | { source: "itunes"; artist: string; songs: Song[]; appleMusicArtistUrl?: string; youtubeSearchUrl: string }
  | { source: "youtube"; artist: string; youtubeSearchUrl: string };
```
The heart of it is one line: try each source in order, the first non-`null` wins.
```ts
const result = (await tryDeezer(name)) ?? (await tryItunes(name));
return NextResponse.json(result ? { ...result, youtubeSearchUrl: yt } : { source: "youtube", artist: name, youtubeSearchUrl: yt });
```
In this project the lookups (`norm`, `tryDeezer`, `tryItunes`) go in `src/lib/previews/artist-audio.ts`, so they can
be unit-tested with a mocked `fetch`; the route file stays thin.

**Why `fetch(url, { next: { revalidate: WEEK } })`?** Next.js keeps the JSON answer of that URL in its data cache
for a week: the second visitor who taps Preview on Korn costs no call to Deezer. (Check the Next.js 16 docs in
`node_modules/next/dist/docs/01-app/` before relying on it: caching changed between versions, see task 033.)

### 2. Card button: `src/components/preview-button.tsx` (`"use client"`)
The card stays a Server Component; only the button is a client component.
```tsx
"use client";
export function PreviewButton({ artist, title }: { artist: string; title: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} data-track="preview" /* + data-track-event, data-track-venue */
              className="… h-9 w-24 rounded-full bg-red-600 …">
        <span aria-hidden="true">▶</span> {t("card.preview")}
      </button>
      {open && <ArtistAudio name={artist} onClose={() => setOpen(false)} />}
    </>
  );
}
```

### 3. The preview itself: `src/components/artist-audio.tsx`
Adapted from the source spec (§4):
- fetches `/api/artist-audio?name=…` once, shows "Loading previews…"
- `deezer`: a click-to-load placeholder, then the `<iframe src={widgetUrl}>` (300 px high)
- `itunes`: the list of songs with `<audio controls preload="none">`; a shared `ref` pauses the previous clip when
  another starts (one clip at a time)
- always: the YouTube link (main action for `youtube`, "More on YouTube" otherwise)

### Analytics (Umami, CLAUDE.md "# ANALYTICS")
| event | where | data |
|---|---|---|
| `preview` (replaces `play`) | Preview button on the card | event, venue |
| `preview-source` | the preview opened, after the route answered | source (`deezer` / `itunes` / `youtube`) |
| `deezer-load` | the "Load Deezer player" placeholder | – |
| `preview-clip` | an iTunes clip starts playing | – |
| `apple-music-link` | "Listen on Apple Music" | – |
| `youtube-link` | the YouTube link in the preview | source |
| `preview-close` | closing the preview | – |

No artist name is needed in the data (the event id already tells it).

### Mobile app (later)
The same route serves the React Native app (source spec §5: `react-native-webview` for Deezer, `expo-audio` for the
clips). Not built in this task; noted in `mobile-app-specs.md`.

## Open questions 🔲
1. Task 029 ("play a short preview of the artist") plans the same feature with a different design (one snippet
   playing on the card). Does task 035 replace it (delete 029), or do both stay?
2. Where does the preview open on tap: a modal / bottom sheet over the list, a panel that unfolds under the card, or
   inside the event details overlay (`EventDetails`)?
3. Deezer cookies: is the tap on "Preview" enough consent (the panel says "Deezer sets cookies" and loads the widget
   at once), or a second tap on a "Load Deezer player" placeholder?
4. Artist name: headliner / first participant, else the event title: OK? And a concert with several participants:
   preview only the first, or a choice between them?
5. Labels: "Preview" in EN; in FR / NL "Aperçu" / "Voorproefje" (or keep "Écouter" / "Luister")?

## Done when
- 🔲 open questions answered and written here as decisions
- 🔲 `GET /api/artist-audio` with the Deezer → iTunes → YouTube chain and server-side caching
- 🔲 the card's Play button is now **Preview** and opens the preview on tap
- 🔲 Deezer widget behind consent; iTunes credits + Apple Music links; one clip at a time; no autoplay
- 🔲 no wrong artist: exact match only, otherwise the YouTube link
- 🔲 unit tests: `norm`, `tryDeezer` / `tryItunes` with a mocked `fetch` (match, no match, Deezer error body)
- 🔲 analytics events above; `play` removed
- 🔲 translations EN / FR / NL
- 🔲 `documentation/api-endpoints.md` documents the route
- 🔲 `website-specs.md` (event card + status) and `mobile-app-specs.md` updated
- 🔲 acceptance criteria of the source spec (§6) checked
