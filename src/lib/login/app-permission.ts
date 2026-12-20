// Does the user's "Allow" for an AI app still count (feature 005, M4)? One rule, for the three places that ask: the OAuth
// server before it skips the Allow page (auth.ts), the MCP at each call (src/lib/mcp/caller.ts) and the list on the
// profile (connected-apps.ts).
import { and, eq, not, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { oauthConsents, oauthRefreshTokens } from "@/db/schema";
import { UNUSED_APP_DAYS } from "@/lib/login/oauth";

/**
 * SQL condition on a row of oauth_consents: the app was used in the last 30 days. Used = allowed, asked to connect
 * (`updated_at`), or renewed its token: a refresh token is valid for 30 days from that moment. The dates of the "Allow"
 * itself count too, so an app that was just allowed, or never gets a refresh token, isn't asked again and again.
 */
export const stillCounts = sql<boolean>`(
  greatest(${oauthConsents.createdAt}, ${oauthConsents.updatedAt}) > now() - make_interval(days => ${UNUSED_APP_DAYS})
  or exists (
    select 1 from ${oauthRefreshTokens}
    where ${oauthRefreshTokens.userId} = ${oauthConsents.userId}
      and ${oauthRefreshTokens.clientId} = ${oauthConsents.clientId}
      and ${oauthRefreshTokens.expiresAt} > now()
  )
)`;

/**
 * An app asks to connect: an "Allow" that no longer counts is deleted, so Better Auth shows the Allow page (it keeps an
 * "Allow" for ever by itself). One that still counts is marked as used.
 */
export async function refreshPermission(userId: string, appId: string): Promise<void> {
  const thisApp = and(eq(oauthConsents.userId, userId), eq(oauthConsents.clientId, appId));
  // the condition is in the DELETE itself: an "Allow" given at the same moment in another tab stays
  await getDb().delete(oauthConsents).where(and(thisApp, not(stillCounts)));
  await getDb().update(oauthConsents).set({ updatedAt: new Date() }).where(thisApp);
}
