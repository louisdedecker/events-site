// "Who is this MCP request from?" (feature 005). The answer comes only from the checked token, never from an argument of
// a tool, and not from the website's login cookie.
import { requireMcpAuth } from "@better-auth/mcp";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { oauthConsents } from "@/db/schema";
import { env } from "@/lib/env";
import { stillCounts } from "@/lib/login/app-permission";
import { getAuth } from "@/lib/login/auth";
import { MARKS_SCOPE, mcpAddress } from "@/lib/login/oauth";

/** `refused`: a token came along, but it isn't (or no longer) valid. Never treated as "nobody" (M7). */
export type Caller = { kind: "nobody" } | { kind: "refused" } | { kind: "user"; userId: string; appId: string };

/** Throws when the check itself fails (database down): that says nothing about the token. */
export async function identifyCaller(request: Request): Promise<Caller> {
  if (!request.headers.get("authorization")) return { kind: "nobody" };

  // Better Auth checks signature, issuer, audience (a token for our MCP), expiry and scope, and only then calls this
  // function. We only want the token's content, not the answer it would send.
  let claims: { sub?: string; azp?: unknown; iat?: number } | undefined;
  const check = requireMcpAuth(
    getAuth(),
    (_request, checked) => {
      claims = checked;
      return new Response();
    },
    { resource: mcpAddress(env.betterAuthUrl), requiredScopes: [MARKS_SCOPE] },
  );
  await check(request);

  if (!claims?.sub || typeof claims.azp !== "string") return { kind: "refused" };
  const userId = claims.sub;
  const appId = claims.azp; // "authorized party": the app the token was given to
  return (await stillAllowed(userId, appId, claims.iat ?? 0)) ? { kind: "user", userId, appId } : { kind: "refused" };
}

/**
 * A signed token is valid for an hour whatever happens, so the user's "Allow" is looked up on every request: after a
 * disconnect (or when the account is deleted) the token stops working at once. A token from before a disconnect stays
 * refused when the user connects the same app again. Same rule as the Allow page for an app unused for 30 days.
 */
async function stillAllowed(userId: string, appId: string, issuedAt: number): Promise<boolean> {
  const [consent] = await getDb()
    .select({ allowedAt: oauthConsents.createdAt })
    .from(oauthConsents)
    .where(and(eq(oauthConsents.userId, userId), eq(oauthConsents.clientId, appId), stillCounts))
    .limit(1);
  // issuedAt is in whole seconds
  return consent !== undefined && Math.floor((consent.allowedAt?.getTime() ?? 0) / 1000) <= issuedAt;
}
