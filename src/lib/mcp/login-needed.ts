// Asking the AI app to connect the user's account (feature 005, M6 and M7): which calls need one, and the `401` answer.
import { env } from "@/lib/env";
import { MARKS_SCOPE, mcpMetadataAddress } from "@/lib/login/oauth";
import { isPersonalSearch } from "./search-events";

type Message = { id?: unknown; method?: unknown; params?: { name?: unknown; arguments?: unknown } };

/** The tools that are always about the user. */
const PERSONAL_TOOLS = new Set(["list_my_artists", "mark_event", "react_to_artist"]);

const OAUTH = { type: "oauth2", scopes: [MARKS_SCOPE] };
/**
 * For ChatGPT, in each tool's `_meta`: does it need an account? Other AI apps ignore it.
 * https://developers.openai.com/apps-sdk/build/auth
 */
export const SECURITY_SCHEMES = {
  public: [{ type: "noauth" }],
  withOrWithoutAccount: [{ type: "noauth" }, OAUTH],
  accountNeeded: [OAUTH],
};

/** `body`: a parsed JSON-RPC message, or several in an array (a batch, 2025-era clients). Anything else: not ours to judge. */
function messagesOf(body: unknown): Message[] {
  const list: unknown[] = Array.isArray(body) ? body : [body];
  return list.filter((m): m is Message => typeof m === "object" && m !== null);
}

/** Does one of these messages ask for something of the user? */
export function needsAccount(body: unknown): boolean {
  return messagesOf(body).some((m) => {
    if (m.method !== "tools/call") return false;
    const { name, arguments: args } = m.params ?? {};
    return PERSONAL_TOOLS.has(String(name)) || (name === "search_events" && isPersonalSearch(args));
  });
}

const REASONS = {
  noAccount: {
    error: "insufficient_scope",
    text: "This needs the user's bel-events account. Ask the user to connect it, then try again.",
  },
  refused: {
    error: "invalid_token",
    text: "The connection to the user's bel-events account has expired or was removed. Ask the user to connect again.",
  },
};

/**
 * HTTP `401`, which makes an AI app offer "Connect". The `WWW-Authenticate` header says where our OAuth server is. ChatGPT
 * reads the same text in the answer of the tool (`mcp/www_authenticate`), with an error and a description.
 */
export function loginNeeded(body: unknown, reason: keyof typeof REASONS): Response {
  const { error, text } = REASONS[reason];
  const where = `resource_metadata="${mcpMetadataAddress(env.betterAuthUrl)}", scope="${MARKS_SCOPE}"`;
  const withError = `Bearer error="${error}", error_description="${text}", ${where}`;

  const answer = ({ id = null, method }: Message) =>
    method === "tools/call"
      ? {
          jsonrpc: "2.0",
          id,
          result: {
            content: [{ type: "text", text }],
            isError: true,
            _meta: { "mcp/www_authenticate": [withError] },
          },
        }
      : { jsonrpc: "2.0", id, error: { code: -32000, message: text } };
  const answers = messagesOf(body).filter((m) => m.id !== undefined).map(answer); // without id: a notification, no answer

  return Response.json(Array.isArray(body) && answers.length > 0 ? answers : (answers[0] ?? answer({})), {
    status: 401,
    // no token sent → no `error` in the header (RFC 6750): nothing was wrong, a login is needed
    headers: { "WWW-Authenticate": reason === "refused" ? withError : `Bearer ${where}` },
  });
}
