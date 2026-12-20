// The AI apps a user connected (feature 005, M25): the list on the profile and "Disconnect". Like lib/marks/marks.ts:
// plain functions that take a userId and never check WHO is calling, the caller (Server Action, page) does.
import { and, eq, min } from "drizzle-orm";
import { getDb } from "@/db";
import { oauthAccessTokens, oauthClients, oauthConsents, oauthRefreshTokens } from "@/db/schema";
import { stillCounts } from "@/lib/login/app-permission";
import { appName, appSite } from "@/lib/login/connect-request";

export interface ConnectedApp {
  /** the app's client id: the public address of its metadata document */
  id: string;
  /** text written by somebody else, cleaned and cut */
  name: string;
  /** "claude.ai", as on the Allow page: another app can copy the name, not this */
  site: string;
  connectedAt: Date;
}

/** The apps the user allowed, the oldest first. Not the ones unused for 30 days (M4): they have to be allowed again. */
export async function getConnectedApps(userId: string): Promise<ConnectedApp[]> {
  const connectedAt = min(oauthConsents.createdAt);
  const rows = await getDb()
    .select({ id: oauthClients.clientId, name: oauthClients.name, connectedAt })
    .from(oauthConsents)
    .innerJoin(oauthClients, eq(oauthClients.clientId, oauthConsents.clientId))
    .where(and(eq(oauthConsents.userId, userId), stillCounts))
    .groupBy(oauthClients.clientId, oauthClients.name) // one line per app, also with two permissions
    .orderBy(connectedAt, oauthClients.clientId);
  return rows.map(({ id, name, connectedAt }) => ({
    id,
    name: appName(name, id),
    site: appSite(id),
    connectedAt: connectedAt!, // Better Auth always writes the date
  }));
}

/**
 * Takes back the user's permission and deletes every token of this app, all or nothing. The access token the app still
 * has stops working at once: the MCP looks the permission up at each call (src/lib/mcp/caller.ts). The marks stay.
 */
export async function disconnectApp(userId: string, appId: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    for (const table of [oauthConsents, oauthAccessTokens, oauthRefreshTokens]) {
      await tx.delete(table).where(and(eq(table.userId, userId), eq(table.clientId, appId)));
    }
  });
}
