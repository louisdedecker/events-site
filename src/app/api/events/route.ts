import type { NextRequest } from "next/server";
import { getEvents } from "@/lib/events/get-events";
import { parseLanguage, sanitize } from "@/lib/events/params";

// GET /api/events?venue=ab&language=fr (task 00006): a bare JSON array of Event, same shape as the n8n endpoint.
// No `export const dynamic` / `runtime`: Next 16 with Cache Components removed them. Reading the query string is
// request data, so this handler runs on every request (not prerendered at build time), on Node.js (needed by `pg`).
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const language = parseLanguage(params);
  const venue = sanitize(params.get("venue"));

  try {
    const events = await getEvents({ language, venue });
    return Response.json(events, {
      headers: { "Cache-Control": "public, max-age=300" }, // clients / proxies may reuse it 5 minutes (see LATER - abuse protection.md)
    });
  } catch (err) {
    console.error("[events] query failed", err); // details in the server log only
    return Response.json({ error: "Service unavailable" }, { status: 503 });
  }
}
