import { describe, expect, it, vi } from "vitest";
import { findArtistAudio, itunesSongs, norm, pickDeezerArtist, spotifySearchUrl, youtubeSearchUrl, type GetJson } from "./artist-audio";

describe("norm", () => {
  it("ignores case, accents, a leading 'The' and punctuation", () => {
    expect(norm("The Black Keys")).toBe(norm("black keys"));
    expect(norm("Black-Keys")).toBe("blackkeys");
    expect(norm("Angèle")).toBe("angele");
    expect(norm("  KoRn ")).toBe("korn");
  });

  it("folds letters NFD doesn't split and stylised ones (Deezer's real Korn is 'KoЯn')", () => {
    expect(norm("KoЯn")).toBe("korn");
    expect(norm("MØ")).toBe("mo");
    expect(norm("Ærøskøbing Œuvre Straße")).toBe("aeroskobingoeuvrestrasse");
  });

  it("keeps different artists different", () => {
    expect(norm("Korn Tribute Band")).not.toBe(norm("Korn"));
  });
});

describe("spotifySearchUrl", () => {
  it("is Spotify's search for the name, URL-encoded", () => {
    expect(spotifySearchUrl(" Daft Punk ")).toBe("https://open.spotify.com/search/Daft%20Punk");
    expect(spotifySearchUrl("Stromaé & co")).toBe("https://open.spotify.com/search/Stroma%C3%A9%20%26%20co");
  });
});

describe("youtubeSearchUrl", () => {
  it("searches for the official channel", () => {
    expect(youtubeSearchUrl("Korn")).toBe("https://www.youtube.com/results?search_query=Korn%20official");
  });
});

describe("pickDeezerArtist", () => {
  it("takes the exact match with the most fans, and with albums", () => {
    const candidates = [
      { id: 1, name: "Korn Tribute Band", nb_fan: 9_000_000, nb_album: 3 },
      { id: 2, name: "Korn", nb_fan: 10, nb_album: 1 },
      { id: 3, name: "KoRn", nb_fan: 2_000_000, nb_album: 20 },
      { id: 4, name: "Korn", nb_fan: 5_000_000, nb_album: 0 },
    ];
    expect(pickDeezerArtist(candidates, "Korn")?.id).toBe(3);
  });

  it("finds Korn under its stylised Deezer name, not the small homonym (real Deezer answer, 2026-12-10)", () => {
    const candidates = [
      { id: 1327, name: "KoЯn", nb_fan: 2_636_854, nb_album: 39 },
      { id: 458, name: "System of a Down", nb_fan: 5_836_163, nb_album: 20 },
      { id: 240940521, name: "Korn", nb_fan: 108, nb_album: 1 },
    ];
    expect(pickDeezerArtist(candidates, "Korn")?.id).toBe(1327);
  });

  it("returns null when no name matches", () => {
    expect(pickDeezerArtist([{ id: 1, name: "Jazz Night Orchestra", nb_album: 2 }], "Jazz Night")).toBeNull();
  });
});

describe("itunesSongs", () => {
  const track = (trackName: string, previewUrl?: string) => ({
    wrapperType: "track",
    trackName,
    collectionName: "Album",
    previewUrl,
    trackViewUrl: `https://music.apple.com/${trackName}`,
    artworkUrl100: "https://img/100.jpg",
  });

  it("keeps tracks with a clip, each title once, skips the artist row", () => {
    const songs = itunesSongs([
      { wrapperType: "artist" },
      track("Freak on a Leash", "https://a/1.m4a"),
      track("Freak on a Leash (Remastered)", "https://a/2.m4a"),
      track("Blind", undefined),
      track("Falling Away from Me [Live]", "https://a/3.m4a"),
    ]);
    expect(songs.map((s) => s.title)).toEqual(["Freak on a Leash", "Falling Away from Me [Live]"]);
    expect(songs[0]).toEqual({
      title: "Freak on a Leash",
      album: "Album",
      previewUrl: "https://a/1.m4a",
      appleMusicUrl: "https://music.apple.com/Freak on a Leash",
      artwork: "https://img/100.jpg",
    });
  });

  it("stops at max", () => {
    const many = Array.from({ length: 15 }, (_, i) => track(`Song ${i}`, `https://a/${i}.m4a`));
    expect(itunesSongs(many)).toHaveLength(10);
  });
});

/** A fake upstream: the first URL that contains a key of `answers` gets its value (an Error is thrown). */
function fakeGetJson(answers: Record<string, unknown>): GetJson {
  return vi.fn(async (url: string) => {
    const key = Object.keys(answers).find((k) => url.includes(k));
    const answer = key ? answers[key] : {};
    if (answer instanceof Error) throw answer;
    return answer;
  });
}

const ITUNES_ARTIST = { results: [{ artistId: 42, artistName: "Korn", artistLinkUrl: "https://music.apple.com/korn" }] };
const ITUNES_SONGS = {
  results: [
    { wrapperType: "artist" },
    { wrapperType: "track", trackName: "Blind", previewUrl: "https://a/b.m4a", trackViewUrl: "https://m/b" },
  ],
};

describe("findArtistAudio", () => {
  it("1. Deezer: the widget of the matching artist", async () => {
    const getJson = fakeGetJson({ "api.deezer.com": { data: [{ id: 1234, name: "Korn", nb_fan: 5, nb_album: 9 }] } });
    expect(await findArtistAudio("Korn", getJson)).toEqual({
      source: "deezer",
      artist: "Korn",
      deezerArtistId: 1234,
      widgetUrl: "https://widget.deezer.com/widget/dark/artist/1234/top_tracks",
      youtubeSearchUrl: "https://www.youtube.com/results?search_query=Korn%20official",
    });
    expect(getJson).toHaveBeenCalledTimes(1); // iTunes not asked
  });

  it("2. iTunes when Deezer has no matching artist", async () => {
    const getJson = fakeGetJson({
      "api.deezer.com": { data: [{ id: 1, name: "Korn Tribute Band", nb_album: 1 }] },
      "itunes.apple.com/search": ITUNES_ARTIST,
      "itunes.apple.com/lookup?id=42": ITUNES_SONGS,
    });
    const result = await findArtistAudio("Korn", getJson);
    expect(result).toMatchObject({ source: "itunes", artist: "Korn", appleMusicArtistUrl: "https://music.apple.com/korn" });
    expect(result.source === "itunes" && result.songs.map((s) => s.title)).toEqual(["Blind"]);
  });

  it("2. iTunes when Deezer fails (quota error)", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const getJson = fakeGetJson({
      "api.deezer.com": new Error("error body from api.deezer.com: {\"code\":4}"),
      "itunes.apple.com/search": ITUNES_ARTIST,
      "itunes.apple.com/lookup?id=42": ITUNES_SONGS,
    });
    expect((await findArtistAudio("Korn", getJson)).source).toBe("itunes");
  });

  it("3. only the YouTube link when nobody matches", async () => {
    const getJson = fakeGetJson({ "api.deezer.com": { data: [] }, "itunes.apple.com/search": { results: [] } });
    expect(await findArtistAudio("zzqxqzz", getJson)).toEqual({
      source: "youtube",
      artist: "zzqxqzz",
      youtubeSearchUrl: "https://www.youtube.com/results?search_query=zzqxqzz%20official",
    });
  });

  it("3. YouTube when the iTunes artist has no song with a clip", async () => {
    const getJson = fakeGetJson({
      "api.deezer.com": { data: [] },
      "itunes.apple.com/search": ITUNES_ARTIST,
      "itunes.apple.com/lookup": { results: [{ wrapperType: "artist" }] },
    });
    expect((await findArtistAudio("Korn", getJson)).source).toBe("youtube");
  });
});
