# Feature spec: Artist audio previews (free, no API keys)

## Goal
On a concert/artist page, a user searches or opens an artist (e.g. **Korn**) and can listen to short previews of that artist's top songs.

Stack: **Next.js** (web, App Router), **React**, **React Native** (Expo). Users are in Belgium → use country `BE`.

## Approach: fallback chain
All lookups run **server-side** in one Next.js route. Clients (web + RN) only call our route.

| Order | Source | What we show | Why |
|---|---|---|---|
| 1 | **Deezer widget** | Deezer's embedded player with the artist's top tracks | Free, no key, real "top tracks" ranking. We only use Deezer's API to look up the artist ID; the **audio plays only inside Deezer's widget** (required by Deezer's terms). |
| 2 | **iTunes Search API** | Our own player with 30s `previewUrl` clips | Free, no key. Used when Deezer finds no matching artist. No guaranteed popularity order. |
| 3 | **YouTube search link** | A "Search on YouTube" button | Last resort. No API, no quota: just a link. |

### Rules (must follow)
- **Deezer:** do NOT play Deezer's raw `preview` MP3 URLs in our own player. Only use the widget iframe for audio. The API is used only to resolve name → artist ID.
- **iTunes:** show a **"Listen on Apple Music"** link (`trackViewUrl`) next to each clip, plus the text **"Previews provided courtesy of iTunes"**. Never download, proxy or store audio files: stream `previewUrl` directly in the client. Playback must start on user tap (no autoplay, no background music).
- **Caching:** cache JSON lookups server-side (iTunes allows about 20 calls/minute, and Deezer about 50 requests per 5 seconds). Cache artist resolution for 7 days.
- **EU/GDPR:** the Deezer iframe sets third-party cookies. Show it behind our cookie consent, or use a click-to-load placeholder ("Load Deezer player").

---

## 1. API contract

`GET /api/artist-audio?name=Korn`

The response is one of these shapes:

```ts
type ArtistAudio =
  | { source: "deezer"; artist: string; deezerArtistId: number; widgetUrl: string; youtubeSearchUrl: string }
  | { source: "itunes"; artist: string; songs: Song[]; appleMusicArtistUrl?: string; youtubeSearchUrl: string }
  | { source: "youtube"; artist: string; youtubeSearchUrl: string };

type Song = {
  title: string;
  album: string;
  previewUrl: string;     // 30s .m4a, stream directly
  appleMusicUrl: string;  // trackViewUrl, required link
  artwork: string;        // 100x100 jpg
};
```

The response always includes `youtubeSearchUrl`, so the UI can show it as a secondary link too.

Example response for Korn:

```json
{
  "source": "deezer",
  "artist": "Korn",
  "deezerArtistId": 123456,
  "widgetUrl": "https://widget.deezer.com/widget/dark/artist/123456/top_tracks",
  "youtubeSearchUrl": "https://www.youtube.com/results?search_query=Korn%20official"
}
```

(`123456` is a placeholder: the real ID comes from the lookup.)

---

## 2. Upstream endpoints (raw examples with Korn)

### Deezer: name → artist ID (no key)
```
GET https://api.deezer.com/search/artist?q=Korn&limit=5
```
Relevant fields per item: `id`, `name`, `nb_fan`, `nb_album`.
Pick the item whose normalized `name` equals the query. If several match, take the one with the highest `nb_fan`.
Note: on quota errors Deezer may return HTTP 200 with `{ "error": { "code": 4 } }`. Check the body as well as the status code.

### Deezer widget (top tracks, audio plays here)
```
https://widget.deezer.com/widget/dark/artist/{deezerArtistId}/top_tracks
```
(`dark` can be replaced with `light`.)

### iTunes: name → artist ID (no key)
```
GET https://itunes.apple.com/search?term=Korn&country=BE&media=music&entity=musicArtist&limit=5
```
Fields: `artistId`, `artistName`, `artistLinkUrl`.

### iTunes: artist → songs with previews
```
GET https://itunes.apple.com/lookup?id={artistId}&entity=song&limit=50&country=BE
```
`results[0]` is the artist and the rest are songs (`wrapperType === "track"`). Fields: `trackName`, `collectionName`, `previewUrl`, `trackViewUrl`, `artworkUrl100`.

### YouTube search link (no API)
```
https://www.youtube.com/results?search_query=Korn%20official
```

---

## 3. Next.js route: `app/api/artist-audio/route.ts`

```ts
import { NextResponse } from "next/server";

const WEEK = 60 * 60 * 24 * 7;
const DAY = 60 * 60 * 24;

const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
   .replace(/^the\s+/, "").replace(/[^a-z0-9]/g, "");

const youtubeSearchUrl = (name: string) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} official`)}`;

async function getJson(url: string, revalidate: number) {
  try {
    const r = await fetch(url, { next: { revalidate } });
    if (!r.ok) return null;
    const j = await r.json();
    if (j?.error) return null; // Deezer reports errors in the body
    return j;
  } catch {
    return null;
  }
}

async function tryDeezer(name: string) {
  const j = await getJson(
    `https://api.deezer.com/search/artist?q=${encodeURIComponent(name)}&limit=5`, WEEK);
  const match = (j?.data ?? [])
    .filter((a: any) => norm(a.name) === norm(name) && a.nb_album > 0)
    .sort((a: any, b: any) => b.nb_fan - a.nb_fan)[0];
  if (!match) return null;
  return {
    source: "deezer" as const,
    artist: match.name as string,
    deezerArtistId: match.id as number,
    widgetUrl: `https://widget.deezer.com/widget/dark/artist/${match.id}/top_tracks`,
  };
}

async function tryItunes(name: string) {
  const s = await getJson(
    `https://itunes.apple.com/search?term=${encodeURIComponent(name)}&country=BE&media=music&entity=musicArtist&limit=5`, WEEK);
  const artist = (s?.results ?? []).find((a: any) => norm(a.artistName) === norm(name));
  if (!artist) return null;

  const l = await getJson(
    `https://itunes.apple.com/lookup?id=${artist.artistId}&entity=song&limit=50&country=BE`, DAY);
  const seen = new Set<string>();
  const songs = (l?.results ?? [])
    .filter((r: any) => r.wrapperType === "track" && r.previewUrl)
    .filter((r: any) => {
      const k = norm(r.trackName.replace(/\(.*?\)|\[.*?\]/g, "")); // drop "(Remastered)", "(Live)"...
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 10)
    .map((r: any) => ({
      title: r.trackName,
      album: r.collectionName,
      previewUrl: r.previewUrl,
      appleMusicUrl: r.trackViewUrl,
      artwork: r.artworkUrl100,
    }));
  if (!songs.length) return null;

  return {
    source: "itunes" as const,
    artist: artist.artistName as string,
    appleMusicArtistUrl: artist.artistLinkUrl as string | undefined,
    songs,
  };
}

export async function GET(req: Request) {
  const name = new URL(req.url).searchParams.get("name")?.trim();
  if (!name) return NextResponse.json({ error: "name required" }, { status: 400 });

  const yt = youtubeSearchUrl(name);
  const result = (await tryDeezer(name)) ?? (await tryItunes(name));

  return NextResponse.json(
    result ? { ...result, youtubeSearchUrl: yt } : { source: "youtube", artist: name, youtubeSearchUrl: yt },
    { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } }
  );
}
```

Test it:
```bash
curl "http://localhost:3000/api/artist-audio?name=Korn"
```

---

## 4. Web component (React / Next.js): `components/ArtistAudio.tsx`

```tsx
"use client";
import { useEffect, useRef, useState } from "react";

export function ArtistAudio({ name }: { name: string }) {
  const [data, setData] = useState<any>(null);
  const [consent, setConsent] = useState(false); // wire to your cookie-consent state
  const current = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    fetch(`/api/artist-audio?name=${encodeURIComponent(name)}`)
      .then(r => r.json()).then(setData);
  }, [name]);

  if (!data) return <p>Loading previews…</p>;

  // Only one iTunes clip plays at a time
  const onPlay = (e: React.SyntheticEvent<HTMLAudioElement>) => {
    if (current.current && current.current !== e.currentTarget) current.current.pause();
    current.current = e.currentTarget;
  };

  return (
    <section>
      {data.source === "deezer" && (
        consent ? (
          <iframe
            title={`${data.artist} top tracks on Deezer`}
            src={data.widgetUrl}
            width="100%" height="300" frameBorder={0}
            allow="encrypted-media; clipboard-write"
          />
        ) : (
          <button onClick={() => setConsent(true)}>
            ▶︎ Load Deezer player (sets Deezer cookies)
          </button>
        )
      )}

      {data.source === "itunes" && (
        <>
          <ul>
            {data.songs.map((s: any) => (
              <li key={s.previewUrl}>
                <img src={s.artwork} alt="" width={50} height={50} />
                <span>{s.title}</span>
                <audio src={s.previewUrl} controls preload="none" onPlay={onPlay} />
                <a href={s.appleMusicUrl} target="_blank" rel="noopener">Listen on Apple Music</a>
              </li>
            ))}
          </ul>
          <small>Previews provided courtesy of iTunes</small>
        </>
      )}

      <a href={data.youtubeSearchUrl} target="_blank" rel="noopener">
        {data.source === "youtube" ? `Search ${data.artist} on YouTube` : "More on YouTube"}
      </a>
    </section>
  );
}
```

Usage: `<ArtistAudio name="Korn" />`

---

## 5. React Native component (Expo)

Install:
```bash
npx expo install expo-audio react-native-webview
```

```tsx
import { useEffect, useState } from "react";
import { View, Text, Pressable, Linking, Image } from "react-native";
import { WebView } from "react-native-webview";
import { useAudioPlayer } from "expo-audio";

const API = "https://YOUR-DOMAIN.com"; // your Next.js deployment

export function ArtistAudio({ name }: { name: string }) {
  const [data, setData] = useState<any>(null);
  const [url, setUrl] = useState<string | null>(null);
  const player = useAudioPlayer(url ?? undefined);

  useEffect(() => {
    fetch(`${API}/api/artist-audio?name=${encodeURIComponent(name)}`)
      .then(r => r.json()).then(setData);
  }, [name]);

  useEffect(() => { if (url) player.play(); }, [url]);

  if (!data) return <Text>Loading previews…</Text>;

  return (
    <View>
      {data.source === "deezer" && (
        <WebView source={{ uri: data.widgetUrl }} style={{ height: 300 }} />
      )}

      {data.source === "itunes" && (
        <>
          {data.songs.map((s: any) => (
            <View key={s.previewUrl} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Image source={{ uri: s.artwork }} style={{ width: 44, height: 44 }} />
              <Pressable onPress={() => (url === s.previewUrl ? player.pause() : setUrl(s.previewUrl))}>
                <Text>{url === s.previewUrl && player.playing ? "⏸" : "▶︎"} {s.title}</Text>
              </Pressable>
              <Pressable onPress={() => Linking.openURL(s.appleMusicUrl)}>
                <Text>Apple Music</Text>
              </Pressable>
            </View>
          ))}
          <Text>Previews provided courtesy of iTunes</Text>
        </>
      )}

      <Pressable onPress={() => Linking.openURL(data.youtubeSearchUrl)}>
        <Text>{data.source === "youtube" ? `Search ${data.artist} on YouTube` : "More on YouTube"}</Text>
      </Pressable>
    </View>
  );
}
```

Note: React Native has no CORS, but always go through our API anyway (one contract, caching, and Deezer/iTunes logic in one place).

---

## 6. Edge cases / acceptance criteria
- [ ] `?name=Korn` returns `source: "deezer"` with a working widget.
- [ ] An artist not on Deezer but on iTunes returns `source: "itunes"` with 1–10 unique songs, each with `previewUrl` and `appleMusicUrl`.
- [ ] An unknown name (e.g. `?name=zzqxqzz`) returns `source: "youtube"` with only the search link.
- [ ] Name matching is exact after normalization (case, accents, leading "The", punctuation), so a search for "Korn" doesn't match "Korn Tribute Band".
- [ ] An empty `name` returns 400.
- [ ] Deezer quota errors (HTTP 200 with an `error` body) fall through to iTunes.
- [ ] Only one preview plays at a time; nothing autoplays on page load (web).
- [ ] The Deezer iframe doesn't load before cookie consent (web).
- [ ] No audio files are stored or proxied by our server.
- [ ] Repeated requests for the same artist are served from cache.

## 7. Nice-to-have (later)
- Store resolved `deezerArtistId` / `itunesArtistId` in our DB on the artist/concert record, so lookups run once per artist.
- Admin override: manually set the correct Deezer ID when the name match is wrong.
- Concert data may already carry a canonical artist name; pass that instead of user input.
