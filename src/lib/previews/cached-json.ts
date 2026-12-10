// The upstream calls of the artist previews (task 035), cached in the server's memory like the events data (task 033).
//
// With Cache Components (next.config.ts), `fetch(url, { next: { revalidate } })` is not how caching works any
// more: a function marked "use cache" keeps its result, keyed by its arguments (here the URL and the lifetime).
// Deezer allows ~50 requests / 5 s and iTunes ~20 / minute: the second visitor who taps Preview on the same artist
// costs no call.
//
// An error is thrown, not returned: a failed call (quota, network) is then not stored, and the next tap tries again.
import { cacheLife } from "next/cache";

/**
 * GET `url` as JSON. `life`: "weeks" for the name → artist lookups (refreshed after 1 week), "days" for the
 * songs of an artist (1 day). Throws on an HTTP error or an `{ error: … }` body (Deezer answers its quota errors
 * with HTTP 200 + `{ "error": { "code": 4 } }`).
 */
export async function cachedJson(url: string, life: "days" | "weeks"): Promise<unknown> {
  "use cache";
  // one call per profile name: cacheLife's types accept the preset names only as literals
  if (life === "days") cacheLife("days");
  else cacheLife("weeks");
  const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).host}`);
  const json = (await res.json()) as { error?: unknown };
  if (json?.error) throw new Error(`error body from ${new URL(url).host}: ${JSON.stringify(json.error)}`);
  return json;
}
