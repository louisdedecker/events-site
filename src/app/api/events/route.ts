import type { NextRequest } from "next/server";
import { filterEvents } from "@/lib/events/filter-events";
import { getEvents } from "@/lib/events/get-events";
import { parseCategory, parseDate, parseLanguage, parseSearch, parseWhen, sanitize } from "@/lib/events/params";

// GET /api/events?venue=ab&language=fr&category=concert&q=jazz&when=week&from=2026-12-01&to=2026-12-31 (tasks 006,
// 011, 021): a bare JSON array of Event, same shape as the n8n endpoint. `category`, `q`, `when`, `from` and `to` use
// the same filter as the /events page (`from` / `to`: API only, they replace `when`).
// No `export const dynamic` / `runtime`: Next 16 with Cache Components removed them. Reading the query string is
// request data, so this handler runs on every request (not prerendered at build time), on Node.js (needed by `pg`).
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const language = parseLanguage(params);
  const venue = sanitize(params.get("venue"));
  const category = parseCategory(params);
  const q = parseSearch(params);
  const when = parseWhen(params);
  const from = parseDate(params, "from");
  const to = parseDate(params, "to");

  try {
    const events = filterEvents(await getEvents({ language, venue }), { category, q, when, from, to });
    return Response.json(events, {
      headers: { "Cache-Control": "public, max-age=300" }, // clients / proxies may reuse it 5 minutes (see LATER - abuse protection.md)
    });
  } catch (err) {
    console.error("[events] query failed", err); // details in the server log only
    return Response.json({ error: "Service unavailable" }, { status: 503 });
  }
}
