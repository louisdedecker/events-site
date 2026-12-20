// An AI app's request to connect (feature 005, M2 and M3), as our login and Allow pages receive it. Better Auth checks
// the request at /api/auth/oauth2/authorize, then sends the browser to one of these pages with the whole request in the
// address, signed (`sig`) and valid for 10 minutes. Nothing is shown before that signature is checked.
import { isAPIError } from "better-auth/api";
import { getAuth } from "@/lib/login/auth";
import { AUTHORIZE_PATH } from "@/lib/login/redirect";

export interface ConnectRequest {
  /** the app's name: text written by somebody else, cleaned and cut */
  app: string;
  /** the site its metadata document was downloaded from ("claude.ai"): unlike the name, it can't be made up */
  site: string;
  /** where the user goes after Allow / Cancel */
  returnTo: { address: string; onThisComputer: boolean };
  /** the signed request, to send back with the answer */
  query: string;
  /** asks the same again: the login mail leads there (the mail is valid for 15 minutes, the signature for 10) */
  again: string;
}

type SearchParams = Record<string, string | string[] | undefined>;

/** null: the address holds no request · "expired": one that is incomplete, changed or too old. */
export async function readConnectRequest(searchParams: SearchParams): Promise<ConnectRequest | "expired" | null> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    for (const one of [value ?? []].flat()) params.append(key, one);
  }
  if (!params.has("sig")) return null;

  const clientId = params.get("client_id") ?? "";
  const query = params.toString();
  let name: unknown;
  try {
    // checks the signature, its date and that the app is the one of the request
    const client = await getAuth().api.getOAuthClientPublicPrelogin({
      body: { client_id: clientId, oauth_query: query },
    });
    name = client.client_name;
  } catch (err) {
    if (isAPIError(err)) return "expired";
    throw err; // the database is down…
  }
  return {
    app: appName(name, clientId),
    site: appSite(clientId),
    returnTo: returnAddress(params.get("redirect_uri")!),
    query,
    again: authorizeAgainPath(params),
  };
}

const MAX_NAME = 40;

/** The name without line breaks and invisible characters (\p{C}: also the ones that reverse the text), cut when long. */
export function appName(name: unknown, clientId: string): string {
  const clean = (typeof name === "string" ? name : "").replace(/\s+/g, " ").replace(/\p{C}/gu, "").trim();
  const letters = [...clean]; // not clean.slice(): it could cut an emoji in two
  if (letters.length > MAX_NAME) return `${letters.slice(0, MAX_NAME).join("")}…`;
  return clean || appSite(clientId);
}

/** The site of the app's metadata document, whose address is the app's id. */
export function appSite(clientId: string): string {
  return new URL(clientId).host;
}

/** The part of the return address that says who gets the answer. Claude Code listens on the user's own computer. */
export function returnAddress(redirectUri: string): ConnectRequest["returnTo"] {
  const { protocol, host, hostname } = new URL(redirectUri);
  const onWeb = protocol === "https:" || protocol === "http:";
  return {
    address: onWeb ? host : `${protocol}//${host}`, // an installed app can have its own kind of address ("cursor://…")
    onThisComputer: onWeb && ["localhost", "127.0.0.1", "[::1]"].includes(hostname),
  };
}

/** The app's own request, without what Better Auth added to it, and without "log in again": that has just been done. */
export function authorizeAgainPath(signed: URLSearchParams): string {
  const params = new URLSearchParams(signed);
  for (const added of ["sig", "exp", "ba_iat", "ba_param", "ba_pl", "max_age"]) params.delete(added);
  const prompt = (params.get("prompt") ?? "").split(" ").filter((p) => p && p !== "login");
  if (prompt.length) params.set("prompt", prompt.join(" "));
  else params.delete("prompt");
  return `${AUTHORIZE_PATH}?${params}`;
}
