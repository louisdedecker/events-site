// Turns the route's params into { id, language } for the detail page and the overlay (task 00014).
// Task 00019: the language is the URL's /<locale>/ segment, no longer a ?language= parameter.

export async function detailParams(params: Promise<{ locale: string; id: string }>) {
  const { locale, id } = await params;
  return { id: decodeId(id), language: locale };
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
