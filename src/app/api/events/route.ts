import type { NextRequest } from "next/server";
import { hasValidToken } from "@/lib/auth";
import { env } from "@/lib/env";
import { filterEvents } from "@/lib/events/filter-events";
import { getEvents } from "@/lib/events/get-events";
import { parseCategory, parseDate, parseLanguage, parseSearch, parseWhen, sanitize } from "@/lib/events/params";

// GET /api/events?venue=ab&language=fr&category=concert&q=jazz&when=week&from=2026-12-01&to=2026-12-31 (tasks 006,
// 011, 021): a bare JSON array of Event, same shape as the n8n endpoint. `category`, `q`, `when`, `from` and `to` use
// the same filter as the /events page (`from` / `to`: API only, they replace `when`).
// No `export const dynamic` / `runtime`: Next 16 with Cache Components removed them. Reading the query string is
// request data, so this handler runs on every request (not prerendered at build time), on Node.js (needed by `pg`).
// Auth: `Authorization: Bearer <EVENTS_API_TOKEN>`, else 401. (A missing EVENTS_API_TOKEN on the server throws: 500,
// never an open endpoint.)
export async function GET(request: NextRequest) {
  // Read the request FIRST: that tells Next this route runs per request. Reading env.eventsApiToken first would make
  // `next build` try to prerender it, without the token (Docker / Coolify build) → "Missing environment variable".
  const params = request.nextUrl.searchParams;
  if (!hasValidToken(request, env.eventsApiToken)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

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
      // the caller may reuse it 5 minutes; "private": a shared proxy must not hand it to someone without the token
      headers: { "Cache-Control": "private, max-age=300" },
    });
  } catch (err) {
    console.error("[events] query failed", err); // details in the server log only
    return Response.json({ error: "Service unavailable" }, { status: 503 });
  }
}
