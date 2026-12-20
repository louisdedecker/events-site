// The AI apps a user connected (feature 005, M25): the list on the profile and "Disconnect". Like lib/marks/marks.ts:
// plain functions that take a userId and never check WHO is calling, the caller (Server Action, page) does.
import { and, eq, isNull, max, min, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { oauthAccessTokens, oauthClients, oauthConsents, oauthRefreshTokens } from "@/db/schema";
import { appName } from "@/lib/login/connect-request";

export interface ConnectedApp {
  /** the app's client id: the public address of its metadata document */
  id: string;
  /** text written by somebody else, cleaned and cut */
  name: string;
  connectedAt: Date;
}

/**
 * The apps the user allowed, the oldest first. Not the ones unused for 30 days (M4): their last refresh token is over,
 * so they have to connect again. An app without a refresh token has just been allowed, or never asked for one: listed.
 */
export async function getConnectedApps(userId: string): Promise<ConnectedApp[]> {
  const db = getDb();
  const lastTokens = db
    .select({ clientId: oauthRefreshTokens.clientId, until: max(oauthRefreshTokens.expiresAt).as("until") })
    .from(oauthRefreshTokens)
    .where(eq(oauthRefreshTokens.userId, userId))
    .groupBy(oauthRefreshTokens.clientId)
    .as("last_tokens");
  const connectedAt = min(oauthConsents.createdAt);
  const rows = await db
    .select({ id: oauthClients.clientId, name: oauthClients.name, connectedAt })
    .from(oauthConsents)
    .innerJoin(oauthClients, eq(oauthClients.clientId, oauthConsents.clientId))
    .leftJoin(lastTokens, eq(lastTokens.clientId, oauthConsents.clientId))
    .where(and(eq(oauthConsents.userId, userId), or(isNull(lastTokens.until), sql`${lastTokens.until} > now()`)))
    .groupBy(oauthClients.clientId, oauthClients.name) // one line per app, also with two permissions
    .orderBy(connectedAt, oauthClients.clientId);
  // connectedAt!: Better Auth always writes the date
  return rows.map((row) => ({ id: row.id, name: appName(row.name, row.id), connectedAt: row.connectedAt! }));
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
