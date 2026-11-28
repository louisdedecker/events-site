// Turns the route's params + searchParams into { id, language } for the detail page and the overlay (task 00014).
import { parseLanguage } from "./params";

type SearchParams = Record<string, string | string[] | undefined>;

export async function detailParams(params: Promise<{ id: string }>, searchParams: Promise<SearchParams>) {
  const { id } = await params;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    for (const v of [value ?? []].flat()) query.append(key, v);
  }
  return { id: decodeId(id), language: parseLanguage(query) };
}

/**
 * "ab%3A123" → "ab:123". Safe on an already-decoded id; a malformed escape ("%zz") is kept as it is.
 *
 * Also drops leading "(.)" (task 00017). Next.js 16.4 dev bug: each time `npm run dev` re-scans src/app after a file
 * change, it adds the interception rewrite /events/:id → /events/(.):id once more instead of replacing it. With two
 * copies the overlay is requested as /events/(.)(.)<id>, our page receives id "(.)<id>" and getEvent() finds nothing
 * → 404. No event id starts with "(.)", so removing it is safe. Production builds have one copy (not affected).
 */
export function decodeId(id: string): string {
  let decoded = id;
  try {
    decoded = decodeURIComponent(id);
  } catch {
    // malformed escape: keep it as it is
  }
  return decoded.replace(/^(?:\(\.\))+/, "");
}
