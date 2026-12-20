// The MCP tool react_to_artist (feature 005, M12): the thumbs of the site's card, in words.
import { z } from "zod";
import { cardArtist } from "@/lib/marks/artists";
import { setArtistReaction } from "@/lib/your-artists/artist-lists";
import { artistMatchKey, YOUR_ARTISTS_LIMITS } from "@/lib/your-artists/names";
import type { IsoDate } from "@/types/events-entities";
import { languageInput, ToolInputError } from "./common";
import { findUpcomingEvent } from "./get-event";

export const reactToArtistInput = z.object({
  reaction: z.enum(["like", "dislike", "clear"]).describe("'clear' takes the artist off the user's lists."),
  artist: z
    .string()
    .trim()
    .max(YOUR_ARTISTS_LIMITS.name)
    .optional()
    .describe("The artist's name, when the user names one. Give `artist` or `eventId`, not both."),
  eventId: z
    .string()
    .max(200)
    .optional()
    .describe("Event id from search_events, when the user talks about an event: its main artist gets the reaction."),
  language: languageInput,
});

export type ReactToArtistArgs = z.output<typeof reactToArtistInput>;

/** What the log may hold of a call: never the artist, nor the event that gives it away. */
export function reactionForLog({ reaction, artist }: ReactToArtistArgs) {
  return { reaction, by: artist ? "artist" : "event" };
}

// The messages of the errors are logged too: no artist's name or event in them.
export async function reactToArtist(args: ReactToArtistArgs, userId: string, today?: IsoDate) {
  if (Boolean(args.artist) === Boolean(args.eventId)) {
    throw new ToolInputError("Give either `artist` (a name) or `eventId` (its main artist), one of the two.");
  }
  const name = args.artist || (await mainArtist(args.eventId!, args.language, today));
  if (!artistMatchKey(name)) throw new ToolInputError("This is not an artist's name.");

  const reaction = args.reaction === "clear" ? null : args.reaction;
  if ((await setArtistReaction(userId, name, reaction)) === "tooMany") {
    throw new ToolInputError(
      `Nothing changed: the user's lists are full (${YOUR_ARTISTS_LIMITS.artists} artists, liked and disliked together). ` +
        "They can remove artists on their bel-events profile.",
      "tooManyArtists",
    );
  }
  return { artist: name, reaction };
}

async function mainArtist(eventId: string, language: string, today?: IsoDate): Promise<string> {
  // with the language: a concert without a list of artists has its title as artist, and the title can be translated
  const event = await findUpcomingEvent(eventId, language, today).catch((err) => {
    if (err instanceof ToolInputError) throw new ToolInputError("No upcoming event with this eventId. Use search_events to find it.");
    throw err;
  });
  const artist = cardArtist(event);
  if (!artist) {
    throw new ToolInputError(
      "This event has no artist to like or dislike. It can only be marked interested or seen, with mark_event.",
    );
  }
  return artist.name;
}
