// The MCP server (tasks 024–026): POST /api/mcp, Streamable HTTP, stateless. Searching is open to everyone; what belongs
// to a user needs their account (feature 005): the AI app sends a token from our OAuth server. Each tool is a thin
// wrapper around a function in src/lib/mcp/, which reads PostgreSQL through the same code as the website.
// Runs on Node.js (the default; `pg` needs it). The next-intl proxy skips /api, so it doesn't touch this route.
import { RESOURCE_MIME_TYPE, registerAppResource, registerAppTool } from "@modelcontextprotocol/ext-apps/server";
import { createMcpHandler } from "mcp-handler";
import { type Caller, identifyCaller } from "@/lib/mcp/caller";
import type { CardsUi, EventCardData } from "@/lib/mcp/card-data";
import { errorForLog, ToolInputError } from "@/lib/mcp/common";
import { getEventSongs, getEventSongsInput, PLAYER_ORIGINS } from "@/lib/mcp/event-songs";
import { getEventDetails, getEventInput } from "@/lib/mcp/get-event";
import { createHandlerCache } from "@/lib/mcp/handler-cache";
import { imageOrigins } from "@/lib/mcp/image-origins";
import { buildInstructions } from "@/lib/mcp/instructions";
import { listMyArtists } from "@/lib/mcp/list-my-artists";
import { listVenues } from "@/lib/mcp/list-venues";
import { loginNeeded, needsAccount, SECURITY_SCHEMES } from "@/lib/mcp/login-needed";
import { markEvent, markEventInput } from "@/lib/mcp/mark-event";
import { reactionForLog, reactToArtist, reactToArtistInput } from "@/lib/mcp/react-to-artist";
import { searchEvents, searchEventsInput } from "@/lib/mcp/search-events";
import { EVENT_CARDS_HTML } from "@/lib/mcp/ui/event-cards.generated";
import { env } from "@/lib/env";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";
import { getVenues } from "@/lib/venues/get-venues";
import { APP_VERSION } from "@/lib/version";

type ToolResult = {
  content: { type: "text"; text: string }[];
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
  _meta?: Record<string, unknown>;
};

/**
 * The event cards page (task 031, MCP Apps). search_events and get_event point to it (`_meta.ui.resourceUri`): a
 * host that supports MCP Apps (claude.ai, Claude Desktop, ChatGPT, VS Code…) loads it in an iframe under the answer
 * and passes it the tool's `structuredContent`; other hosts ignore it and only read the text.
 * The page is src/lib/mcp/ui/event-cards.page.tsx, bundled into one HTML string by `npm run mcp:ui`.
 */
const CARDS_URI = "ui://bel-events/event-cards.html";

/**
 * Runs one tool and turns its outcome into an MCP tool result:
 * - data → JSON text (the model reads JSON fine, and it is what the MCP Inspector shows)
 *   - `ui` set: the same data as `structuredContent`, with what the event cards page needs besides in its `ui`
 *   - `structured`: the same data as `structuredContent`, for a tool the buttons on the cards call
 * - ToolInputError → `isError: true` + the message, so the model can fix its call (unknown venue, unknown id…)
 * - anything else (database down…) → `isError: true` + a generic message; the details go to the server log only
 * One log line per call (tool, arguments, time): enough to see what the model asked for (task 024, Part 4). `args` is
 * only for that line: a tool with something private in its arguments passes less.
 */
async function run(
  tool: string,
  args: unknown,
  fn: () => Promise<Record<string, unknown> & { cards?: EventCardData[] }>,
  { ui, structured = false }: { ui?: Omit<CardsUi, "cards" | "connectUrl">; structured?: boolean } = {},
): Promise<ToolResult> {
  const started = Date.now();
  try {
    const { cards = [], ...data } = await fn();
    console.log(`[mcp] ${tool} ${JSON.stringify(args)} ok ${Date.now() - started}ms`);
    const content: ToolResult["content"] = [{ type: "text", text: JSON.stringify(data) }];
    if (ui) {
      const connectUrl = new URL(`/${ui.language}/connect-ai`, env.betterAuthUrl).href;
      return { content, structuredContent: { ...data, ui: { ...ui, cards, connectUrl } satisfies CardsUi } };
    }
    return { content, ...(structured && { structuredContent: data }) };
  } catch (err) {
    if (err instanceof ToolInputError) {
      console.log(`[mcp] ${tool} ${JSON.stringify(args)} rejected: ${err.message}`);
      const _meta = err.reason && { "bel-events/reason": err.reason };
      return { content: [{ type: "text", text: err.message }], isError: true, ...(_meta && { _meta }) };
    }
    console.error(`[mcp] ${tool} ${JSON.stringify(args)} failed`, errorForLog(err));
    return { content: [{ type: "text", text: "The events service is unavailable, try again later." }], isError: true };
  }
}

type ToolContext = { http?: { req?: Request; authInfo?: { extra?: Record<string, unknown> } } };

/** The user who asks, if there is one: put there by `answer` below, from the checked token. */
function userOf(ctx: ToolContext): string | undefined {
  const userId = ctx.http?.authInfo?.extra?.userId;
  return typeof userId === "string" ? userId : undefined;
}
/** The same, for a tool that can't work without. */
function userIdOf(ctx: ToolContext): string {
  const userId = userOf(ctx);
  if (!userId) throw new Error("personal tool called without a user");
  return userId;
}

/** A tool that changes the user's marks (M14): the AI app may ask to confirm. Nothing is lost: each change can be undone. */
const WRITES = { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false };

/** MCP Apps: the model calls these tools, and so do the buttons on the event cards (M16). */
const FOR_CARDS_TOO = { visibility: ["model", "app"] };

/** MCP Apps: for the page only, the AI app doesn't show the tool to the model. */
const FOR_CARDS_ONLY = { visibility: ["app"] };

/**
 * get_event_songs asks Deezer and iTunes: 30 a minute per user or IP, as GET /api/artist-audio. Counted per call, because a
 * batch is one request for the limiter below.
 */
const songsLimiter = createRateLimiter({ max: 30, windowMs: 60_000 });

type Venues = Awaited<ReturnType<typeof getVenues>>;

/** The MCP server, with these venues in its instructions and their cities in search_events' description. */
function makeHandler(venues: Venues) {
  const cities = [...new Set(venues.map((v) => v.city))].join(", ") || "Brussels, …";
  return createMcpHandler(
    (server) => {
      // registerAppTool = server.registerTool + `_meta.ui` filled in for MCP Apps (task 031)
      registerAppTool(
        server,
        "search_events",
        {
          title: "Search events",
          description:
            "Search UPCOMING events (concerts, movies, theatre, comedy, dance, exhibitions, festivals, workshops…) at " +
            `venues in Belgium (${cities}): today and later only, never past events. All arguments are optional ` +
            "and combine (AND). Convert relative dates ('this weekend', 'next Friday') to from / to yourself. When the " +
            "user names a venue or a city, pass it as `venue` or `city`. Returns `total` (all matches) and at most " +
            "`limit` short events; if total > the events returned, narrow the search, or get the next ones with `offset`. " +
            "Works without an account, sorted by date. With the user's bel-events account: `show` gives their own events " +
            "(interested, new, seen, liked or disliked artists), the default order is 'for-you', and each event has their " +
            "`marks`: interested, seen, and its main artist with their reaction. " +
            "Use get_event for the full details (description, all dates, prices, tickets) of one event.",
          inputSchema: searchEventsInput,
          annotations: { readOnlyHint: true, openWorldHint: false },
          _meta: { ui: { resourceUri: CARDS_URI }, securitySchemes: SECURITY_SCHEMES.withOrWithoutAccount },
        },
        async (args, ctx) =>
          run("search_events", args, () => searchEvents(args, { userId: userOf(ctx) }), {
            ui: { language: args.language, account: Boolean(userOf(ctx)), search: args },
          }),
      );

      registerAppTool(
        server,
        "get_event",
        {
          title: "Get event details",
          description:
            "Full details of ONE upcoming event, by its id from search_events: description (shortened), tags, " +
            "address, every date still to come with its status (available, sold_out, cancelled…), prices, ticket " +
            "link and performers when known, and the event's web page. With the user's bel-events account also their " +
            "`marks`, as in search_events. Past events are not found.",
          inputSchema: getEventInput,
          annotations: { readOnlyHint: true, openWorldHint: false },
          _meta: { ui: { resourceUri: CARDS_URI }, securitySchemes: SECURITY_SCHEMES.withOrWithoutAccount },
        },
        async (args, ctx) =>
          run("get_event", args, () => getEventDetails(args, { userId: userOf(ctx) }), {
            ui: { language: args.language, account: Boolean(userOf(ctx)) },
          }),
      );

      server.registerTool(
        "list_venues",
        {
          title: "List venues and categories",
          description:
            "The venues that have upcoming events, as { code, name, city } (e.g. { code: 'ab', name: " +
            "'Ancienne Belgique', city: 'Brussels' }), and the valid categories. For questions about the venues " +
            "themselves; search_events takes a venue's name or code directly, no need to call this first.",
          annotations: { readOnlyHint: true, openWorldHint: false },
          _meta: { securitySchemes: SECURITY_SCHEMES.public },
        },
        async () => run("list_venues", {}, () => listVenues()),
      );

      server.registerTool(
        "list_my_artists",
        {
          title: "List my artists",
          description:
            "The artists the user likes and dislikes on bel-events, as { liked: [names], disliked: [names] }, A to Z, " +
            "as the user typed them. For questions like 'which artists do I like?'. Needs the user's bel-events " +
            "account: the app asks the user to connect it.",
          annotations: { readOnlyHint: true, openWorldHint: false },
          _meta: { securitySchemes: SECURITY_SCHEMES.accountNeeded },
        },
        async (ctx) => run("list_my_artists", {}, () => listMyArtists(userIdOf(ctx))),
      );

      server.registerTool(
        "mark_event",
        {
          title: "Mark an event",
          description:
            "Marks ONE upcoming event as interested or seen for the user, or takes the mark off. For 'I'm interested in " +
            "this one', 'remember this event', 'I've already seen that one'. For 'I like this event / artist' use " +
            "react_to_artist. Only when the user asks for it. Answers the event's marks, and in `changed` the ids of the events " +
            "changed ('seen' covers every date of the show). Needs the user's bel-events account: the app asks the user to connect it.",
          inputSchema: markEventInput,
          annotations: WRITES,
          _meta: { ui: FOR_CARDS_TOO, securitySchemes: SECURITY_SCHEMES.accountNeeded },
        },
        async (args, ctx) => run("mark_event", args, () => markEvent(args, userIdOf(ctx)), { structured: true }),
      );

      server.registerTool(
        "react_to_artist",
        {
          title: "Like or dislike an artist",
          description:
            "Puts an artist in the user's liked or disliked artists, or takes it off them ('clear'). By name ('I love " +
            "Stromae') or by event: on bel-events a like belongs to an artist, so 'I like this event' = like its main artist. " +
            "Always tell the user which artist it was: the answer names it. An event without an artist (most exhibitions, " +
            "movies…) can only be marked interested or seen, with mark_event. Only when the user asks for it. Needs the user's " +
            "bel-events account: the app asks the user to connect it.",
          inputSchema: reactToArtistInput,
          annotations: WRITES,
          _meta: { ui: FOR_CARDS_TOO, securitySchemes: SECURITY_SCHEMES.accountNeeded },
        },
        async (args, ctx) =>
          run("react_to_artist", reactionForLog(args), () => reactToArtist(args, userIdOf(ctx)), { structured: true }),
      );

      server.registerTool(
        "get_event_songs",
        {
          title: "Songs of an event's artist",
          description:
            "For the event cards page: where the songs of one upcoming event's main artist can be played (Deezer's player, " +
            "iTunes clips, or a YouTube search). Not needed to answer a question.",
          inputSchema: getEventSongsInput,
          annotations: { readOnlyHint: true, openWorldHint: true },
          _meta: { ui: FOR_CARDS_ONLY, securitySchemes: SECURITY_SCHEMES.withOrWithoutAccount },
        },
        async (args, ctx) =>
          run(
            "get_event_songs",
            args,
            () => {
              const userId = userOf(ctx);
              const key = userId ? `user ${userId}` : `ip ${clientIp(ctx.http?.req?.headers ?? new Headers())}`;
              if (!songsLimiter.take(key).ok) throw new ToolInputError("Too many requests, try again in a minute.");
              return getEventSongs(args);
            },
            { structured: true },
          ),
      );

      // The page itself (task 031). The CSP lists the image origins, read from the database: without them the
      // sandboxed iframe shows no venue image; and Deezer's player and Apple's clips (feature 005, M18). Read by the host once per page load, not per tool call.
      registerAppResource(
        server,
        "event-cards",
        CARDS_URI,
        { description: "Event cards for search_events and get_event results." },
        async () => ({
          contents: [
            {
              uri: CARDS_URI,
              mimeType: RESOURCE_MIME_TYPE, // "text/html;profile=mcp-app"
              text: EVENT_CARDS_HTML,
              _meta: {
                ui: {
                  csp: {
                    resourceDomains: [...(await imageOrigins()), ...PLAYER_ORIGINS.clips],
                    frameDomains: PLAYER_ORIGINS.players,
                  },
                  prefersBorder: false,
                },
              },
            },
          ],
        }),
      );
    },
    {
      serverInfo: { name: "bel-events", version: APP_VERSION },
      // shown to the model once, when the host connects: what this server is for, and its venues
      instructions: buildInstructions(venues),
    },
  );
}

/** Task 030: the venues in the instructions are checked at most every 24 h (decision 1). */
const getHandler = createHandlerCache({ load: getVenues, make: makeHandler, maxAgeMs: 24 * 60 * 60_000 });

/**
 * 60 requests / minute (task 027): a conversation makes a few calls per question, a script in a loop gets 429 after one
 * second. Per user with an account, because all users of claude.ai come from the same few addresses; per IP without.
 * In memory: one container on Coolify.
 */
const limiter = createRateLimiter({ max: 60, windowMs: 60_000 });

async function answer(request: Request): Promise<Response> {
  let caller: Caller;
  try {
    caller = await identifyCaller(request);
  } catch (err) {
    // not a 401: the token may be fine, and the AI app would ask the user to connect again
    console.error("[mcp] token not checked", errorForLog(err));
    return Response.json({ error: "The events service is unavailable, try again later." }, { status: 503 });
  }

  const ip = clientIp(request.headers);
  const verdict = limiter.take(caller.kind === "user" ? `user ${caller.userId}` : `ip ${ip}`);
  if (!verdict.ok) {
    console.warn(`[mcp] rate limited ${caller.kind === "user" ? "a user" : ip}`);
    return Response.json(
      { error: "Too many requests, try again later." },
      { status: 429, headers: { "Retry-After": String(verdict.retryAfter) } },
    );
  }

  if (caller.kind === "user") {
    // mcp-handler passes `auth` on to the tools as ctx.http.authInfo (see userIdOf). The token itself stays here.
    request.auth = { token: "", clientId: caller.appId, scopes: [], extra: { userId: caller.userId } };
  } else {
    // a copy, because a body can be read only once; not JSON: the handler answers with its own error
    const body: unknown = await request.clone().json().catch(() => undefined);
    if (caller.kind === "refused") return loginNeeded(body, "refused");
    if (needsAccount(body)) return loginNeeded(body, "noAccount");
  }
  return (await getHandler())(request);
}

// GET: 405 from mcp-handler (stateless, no event stream to open); MCP messages are POSTs
export { answer as GET, answer as POST };
