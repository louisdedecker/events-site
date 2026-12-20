// The MCP tool list_my_artists (feature 005, M13): the user's two lists, as typed on the profile or with the thumbs.
import { getArtistList } from "@/lib/your-artists/artist-lists";

export async function listMyArtists(userId: string) {
  const [liked, disliked] = await Promise.all([getArtistList(userId, "like"), getArtistList(userId, "dislike")]);
  return { liked, disliked };
}
