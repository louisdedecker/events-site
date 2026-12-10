import type { NextRequest } from "next/server";
import { cachedJson } from "@/lib/previews/cached-json";
import { findArtistAudio } from "@/lib/previews/artist-audio";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";

// GET /api/artist-audio?name=Korn (task 035): where to listen to an artist's top tracks. Deezer's widget, else
// iTunes 30 s clips, else a YouTube search link (src/lib/previews/artist-audio.ts). Called by the card's Preview
// button on tap, later by the mobile app.
// Reading the query string is request data: runs on every request; the upstream answers are cached (cached-json.ts).

/** Open route that spends Deezer's / iTunes' quota: 30 lookups / minute per IP is plenty for a person tapping. */
const limiter = createRateLimiter({ max: 30, windowMs: 60_000 });

export async function GET(request: NextRequest) {
  const name = request.nextUrl.searchParams.get("name")?.trim() ?? "";
  if (!name || name.length > 200) {
    return Response.json({ error: "name required (1 to 200 characters)" }, { status: 400 });
  }

  const verdict = limiter.take(clientIp(request.headers));
  if (!verdict.ok) {
    return Response.json(
      { error: "Too many requests" },
      { status: 429, headers: { "Retry-After": String(verdict.retryAfter) } },
    );
  }

  const audio = await findArtistAudio(name, cachedJson);
  return Response.json(audio, {
    // browsers / proxies may reuse the answer 1 day (and serve it while refreshing for a week)
    headers: { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" },
  });
}
