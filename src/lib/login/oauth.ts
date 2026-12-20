// What an AI app can ask for (feature 005), shared by the OAuth server (auth.ts) and the MCP route that checks its tokens.

/** See and change the user's marks and liked / disliked artists. The only right there is. */
export const MARKS_SCOPE = "marks";

/** `offline_access`: the app also gets a refresh token, so it stays connected when the user logs out of the website. */
export const AI_APP_SCOPES = [MARKS_SCOPE, "offline_access"] as const;

/** The MCP's public address: the only thing an access token is valid for (its "audience"). */
export function mcpAddress(siteUrl: string): string {
  return new URL("/api/mcp", siteUrl).toString();
}
