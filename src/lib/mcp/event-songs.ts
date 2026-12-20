// The songs of the preview in the chat (feature 005, M18): the same source as GET /api/artist-audio. Asked by event, not by
// name: our server then only looks up the artists of our own upcoming events, each kept for a week (cached-json.ts).
import type { z } from "zod";
import { previewArtist } from "@/lib/events/cell-event";
import { findArtistAudio } from "@/lib/previews/artist-audio";
import { cachedJson } from "@/lib/previews/cached-json";
import type { IsoDate } from "@/types/events-entities";
import { eventCardData } from "./card-data";
import { dayOf, upcomingSessions } from "./common";
import { findUpcomingEvent, getEventInput } from "./get-event";

/** `language`: an event without artists is looked up by its title. */
export const getEventSongsInput = getEventInput;

/** What the page's security rules must allow to play them: Deezer's player, and Apple's clips with their artwork. */
export const PLAYER_ORIGINS = {
  players: ["https://widget.deezer.com"],
  clips: ["https://audio-ssl.itunes.apple.com", ...[1, 2, 3, 4, 5].map((n) => `https://is${n}-ssl.mzstatic.com`)],
};

export async function getEventSongs({ id, language }: z.output<typeof getEventSongsInput>, today?: IsoDate) {
  const day = dayOf(today);
  const event = await findUpcomingEvent(id, language, day);
  // the artist as the page knows it: from the dates still to come
  const { artist } = eventCardData(event, upcomingSessions(event.sessions, day));
  return { audio: await findArtistAudio(previewArtist({ artist, title: event.title }), cachedJson) };
}
