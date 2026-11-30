// The MCP server (tasks 024–026): POST /api/mcp, Streamable HTTP, stateless. Open, no login (task 024): the tools
// are read-only and the data is public. Each tool is a thin wrapper around a function in src/lib/mcp/, which reads
// PostgreSQL through the same src/lib/events code as the website and GET /api/events.
// Runs on Node.js (the default; `pg` needs it). The next-intl proxy skips /api, so it doesn't touch this route.
import { createMcpHandler } from "mcp-handler";
import { ToolInputError } from "@/lib/mcp/common";
import { getEventDetails, getEventInput } from "@/lib/mcp/get-event";
import { listVenues } from "@/lib/mcp/list-venues";
import { searchEvents, searchEventsInput } from "@/lib/mcp/search-events";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";
import { APP_VERSION } from "@/lib/version";

type ToolResult = { content: { type: "text"; text: string }[]; isError?: boolean };

/**
 * Runs one tool and turns its outcome into an MCP tool result:
 * - data → JSON text (the model reads JSON fine, and it is what the MCP Inspector shows)
 * - ToolInputError → `isError: true` + the message, so the model can fix its call (unknown venue, unknown id…)
 * - anything else (database down…) → `isError: true` + a generic message; the details go to the server log only
 * One log line per call (tool, arguments, time): enough to see what the model asked for (task 024, Part 4).
 */
async function run(tool: string, args: unknown, fn: () => Promise<unknown>): Promise<ToolResult> {
  const started = Date.now();
  try {
    const data = await fn();
    console.log(`[mcp] ${tool} ${JSON.stringify(args)} ok ${Date.now() - started}ms`);
    return { content: [{ type: "text", text: JSON.stringify(data) }] };
  } catch (err) {
    if (err instanceof ToolInputError) {
      console.log(`[mcp] ${tool} ${JSON.stringify(args)} rejected: ${err.message}`);
      return { content: [{ type: "text", text: err.message }], isError: true };
    }
    console.error(`[mcp] ${tool} ${JSON.stringify(args)} failed`, err);
    return { content: [{ type: "text", text: "The events service is unavailable, try again later." }], isError: true };
  }
}

const handler = createMcpHandler(
  (server) => {
    server.registerTool(
      "search_events",
      {
        title: "Search events",
        description:
          "Search UPCOMING events (concerts, movies, theatre, comedy, dance, exhibitions, festivals, workshops…) at " +
          "venues in Belgium (Brussels, …): today and later only, never past events. All arguments are optional " +
          "and combine (AND). Convert relative dates ('this weekend', 'next Friday') to from / to yourself. When the " +
          "user names a venue, call list_venues first to get its code. Returns `total` (all matches) and at most " +
          "`limit` short events, sorted by date; if total > the events returned, narrow the search or raise limit. " +
          "Use get_event for the full details (description, all dates, prices, tickets) of one event.",
        inputSchema: searchEventsInput,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) => run("search_events", args, () => searchEvents(args)),
    );

    server.registerTool(
      "get_event",
      {
        title: "Get event details",
        description:
          "Full details of ONE upcoming event, by its id from search_events: description (shortened), tags, " +
          "address, every date still to come with its status (available, sold_out, cancelled…), prices, ticket " +
          "link and performers when known, and the event's web page. Past events are not found.",
        inputSchema: getEventInput,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) => run("get_event", args, () => getEventDetails(args)),
    );

    server.registerTool(
      "list_venues",
      {
        title: "List venues and categories",
        description:
          "The venues that have upcoming events, as { code, name } (e.g. { code: 'ab', name: 'Ancienne Belgique' }), " +
          "and the valid categories. Call it before search_events when the user names a venue: search_events " +
          "takes the venue's code, not its name.",
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async () => run("list_venues", {}, () => listVenues()),
    );
  },
  {
    serverInfo: { name: "bel-events", version: APP_VERSION },
    // shown to the model once, when the host connects: what this server is for
    instructions:
      "bel-events: upcoming cultural events (concerts, movies, theatre, exhibitions…) scraped from venues' " +
      "websites in Belgium. Read-only. Typical flow: list_venues (if a venue is named) → search_events → get_event. " +
      "Give the user the event's url so they can check it and buy tickets on the venue's site.",
  },
);

/**
 * Open server = rate limited per IP (task 027). 60 requests / minute: a conversation makes a few calls per question,
 * a script in a loop gets 429 after one second. In memory: one container on Coolify.
 */
const limiter = createRateLimiter({ max: 60, windowMs: 60_000 });

async function limited(request: Request): Promise<Response> {
  const ip = clientIp(request.headers);
  const verdict = limiter.take(ip);
  if (!verdict.ok) {
    console.warn(`[mcp] rate limited ${ip}`);
    return Response.json(
      { error: "Too many requests, try again later." },
      { status: 429, headers: { "Retry-After": String(verdict.retryAfter) } },
    );
  }
  return handler(request);
}

// GET: 405 from mcp-handler (stateless, no event stream to open); MCP messages are POSTs
export { limited as GET, limited as POST };
