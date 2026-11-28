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

/** "ab%3A123" → "ab:123". Safe on an already-decoded id; a malformed escape ("%zz") is kept as it is. */
export function decodeId(id: string): string {
  try {
    return decodeURIComponent(id);
  } catch {
    return id;
  }
}
