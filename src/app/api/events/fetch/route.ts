import { hasValidToken } from "@/lib/auth";
import { env } from "@/lib/env";
import { importEvents, ImportRunningError } from "@/lib/import/import-events";

// POST /api/events/fetch: called by n8n at the end of the scrape loop (task 005).
// No `dynamic` / `runtime` exports: removed with Cache Components in Next 16. POST handlers are never prerendered,
// and the default runtime is already Node.js (needed by `pg` and `fs`).

// Upper limit for platforms that enforce one (serverless). Our Node server on Coolify doesn't, but it documents intent.
export const maxDuration = 300; // seconds

export async function POST(request: Request) {
  try {
    if (!hasValidToken(request, env.eventsFetchToken)) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    return Response.json(await importEvents());
  } catch (err) {
    if (err instanceof ImportRunningError) {
      return Response.json({ error: "Import already running" }, { status: 409 });
    }
    // Details in the server log only: an error message can contain paths, SQL or host names.
    console.error("[import] failed", err);
    return Response.json({ error: "Import failed" }, { status: 500 });
  }
}
