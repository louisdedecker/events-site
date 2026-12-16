// Artist audio previews (task 035): an artist name → where to listen to
// its top tracks. A fallback chain: Deezer's widget → iTunes 30 s clips → a YouTube search link.
// The upstream calls go through `getJson` (an argument), so the tests can pass a fake one; the route passes the
// cached one of cached-json.ts.

/** One iTunes song with a 30 s clip. */
export interface Song {
  title: string;
  album: string;
  /** 30 s .m4a on Apple's servers: the browser streams it, we never download, proxy or store it. */
  previewUrl: string;
  /** "Listen on Apple Music" (trackViewUrl): Apple's terms require it next to each clip. */
  appleMusicUrl: string;
  /** 100×100 jpg */
  artwork: string;
}

export type ArtistAudio =
  | { source: "deezer"; artist: string; deezerArtistId: number; widgetUrl: string; youtubeSearchUrl: string }
  | { source: "itunes"; artist: string; songs: Song[]; appleMusicArtistUrl?: string; youtubeSearchUrl: string }
  | { source: "youtube"; artist: string; youtubeSearchUrl: string };

/** Fetches a URL's JSON; throws on a network / HTTP / quota error (an error is never cached, see cached-json.ts). */
export type GetJson = (url: string, life: "days" | "weeks") => Promise<unknown>;

/** The accents NFD splits off ("è" → "e" + "̀"): U+0300 to U+036F. */
const COMBINING_ACCENTS = /[\u0300-\u036f]/g;

/**
 * Letters NFD doesn't split into "letter + accent", and stylised ones: Deezer names Korn "KoЯn" (a Cyrillic Я).
 * Without this, "KoЯn" → "kon" ≠ "korn", and the exact match picks a 108-fan homonym "Korn" instead.
 */
const LOOK_ALIKES: Record<string, string> = { я: "r", ø: "o", æ: "ae", œ: "oe", ß: "ss", đ: "d", ł: "l", ð: "d", þ: "th" };
const LOOK_ALIKE_RE = new RegExp(`[${Object.keys(LOOK_ALIKES).join("")}]`, "g");

/**
 * The form two artist names are compared in: lower case, no accents, no leading "The", letters and digits only.
 * "The Black Keys" = "black keys" = "Black-Keys"; "Angèle" = "angele"; "KoЯn" = "Korn"; "Mø" = "Mo".
 */
export function norm(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(COMBINING_ACCENTS, "")
    .replace(LOOK_ALIKE_RE, (c) => LOOK_ALIKES[c])
    .trim()
    .replace(/^the\s+/, "")
    .replace(/[^a-z0-9]/g, "");
}

/** The last resort, and a secondary link in every answer: "Korn" → …/results?search_query=Korn%20official */
export function youtubeSearchUrl(name: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} official`)}`;
}

/** Spotify's search, on the web or in the app when it is installed: "Daft Punk" → open.spotify.com/search/Daft%20Punk
 *  (2026-12-16, the preview's Spotify icon). */
export function spotifySearchUrl(name: string): string {
  return `https://open.spotify.com/search/${encodeURIComponent(name.trim())}`;
}

export function deezerWidgetUrl(id: number): string {
  return `https://widget.deezer.com/widget/dark/artist/${id}/top_tracks`;
}

interface DeezerArtist {
  id: number;
  name: string;
  nb_fan?: number;
  nb_album?: number;
}

/**
 * The Deezer artist whose name matches exactly (after norm) and has at least one album; several = the one with the
 * most fans. null = no match: "Korn" never picks "Korn Tribute Band", "Jazz Night" picks nothing.
 */
export function pickDeezerArtist(candidates: DeezerArtist[], name: string): DeezerArtist | null {
  const wanted = norm(name);
  let best: DeezerArtist | null = null;
  for (const a of candidates) {
    if (norm(a.name) !== wanted || !(a.nb_album && a.nb_album > 0)) continue;
    if (!best || (a.nb_fan ?? 0) > (best.nb_fan ?? 0)) best = a;
  }
  return best;
}

interface ItunesTrack {
  wrapperType?: string;
  trackName?: string;
  collectionName?: string;
  previewUrl?: string;
  trackViewUrl?: string;
  artworkUrl100?: string;
}

/**
 * The songs of an iTunes lookup that have a clip, at most `max`, each title once: "Freak on a Leash (Remastered)"
 * and "Freak on a Leash (Live)" are the same song.
 */
export function itunesSongs(results: ItunesTrack[], max = 10): Song[] {
  const seen = new Set<string>();
  const songs: Song[] = [];
  for (const r of results) {
    if (r.wrapperType !== "track" || !r.previewUrl || !r.trackName || !r.trackViewUrl) continue;
    const key = norm(r.trackName.replace(/\(.*?\)|\[.*?\]/g, ""));
    if (seen.has(key)) continue;
    seen.add(key);
    songs.push({
      title: r.trackName,
      album: r.collectionName ?? "",
      previewUrl: r.previewUrl,
      appleMusicUrl: r.trackViewUrl,
      artwork: r.artworkUrl100 ?? "",
    });
    if (songs.length === max) break;
  }
  return songs;
}

/** 1. Deezer: the API only turns the name into an artist id; the audio plays in Deezer's widget (Deezer's terms). */
export async function tryDeezer(name: string, getJson: GetJson) {
  const j = (await getJson(
    `https://api.deezer.com/search/artist?q=${encodeURIComponent(name)}&limit=5`,
    "weeks",
  )) as { data?: DeezerArtist[] };
  const match = pickDeezerArtist(j.data ?? [], name);
  if (!match) return null;
  return {
    source: "deezer" as const,
    artist: match.name,
    deezerArtistId: match.id,
    widgetUrl: deezerWidgetUrl(match.id),
  };
}

/** 2. iTunes: the artist (country BE), then its songs with a clip. */
export async function tryItunes(name: string, getJson: GetJson) {
  const s = (await getJson(
    `https://itunes.apple.com/search?term=${encodeURIComponent(name)}&country=BE&media=music&entity=musicArtist&limit=5`,
    "weeks",
  )) as { results?: { artistId: number; artistName: string; artistLinkUrl?: string }[] };
  const wanted = norm(name);
  const artist = (s.results ?? []).find((a) => norm(a.artistName) === wanted);
  if (!artist) return null;

  const l = (await getJson(
    `https://itunes.apple.com/lookup?id=${artist.artistId}&entity=song&limit=50&country=BE`,
    "days",
  )) as { results?: ItunesTrack[] };
  const songs = itunesSongs(l.results ?? []);
  if (songs.length === 0) return null;
  return {
    source: "itunes" as const,
    artist: artist.artistName,
    appleMusicArtistUrl: artist.artistLinkUrl,
    songs,
  };
}

/**
 * The whole chain. A source that fails (network, quota) counts as "nothing found there": the next one is tried,
 * and the YouTube link is always there in the end.
 */
export async function findArtistAudio(name: string, getJson: GetJson): Promise<ArtistAudio> {
  const youtube = youtubeSearchUrl(name);
  for (const source of [tryDeezer, tryItunes]) {
    try {
      const found = await source(name, getJson);
      if (found) return { ...found, youtubeSearchUrl: youtube };
    } catch (err) {
      console.warn(`[artist-audio] ${source.name} failed for "${name}"`, err);
    }
  }
  return { source: "youtube", artist: name, youtubeSearchUrl: youtube };
}
