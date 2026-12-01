// Who is logged in? (task 013) For server components and route handlers.
import { headers } from "next/headers";
import { getAuth } from "@/lib/login/auth";

/** The session of the current request (user + session), or null for an anonymous visitor. */
export async function getSession() {
  // headers() = the request's headers, cookie included. It makes the component dynamic: wrap it in <Suspense>.
  // headers() FIRST: at build time it stops here (the part is rendered per request), before getAuth() reads
  // DATABASE_URL / BETTER_AUTH_SECRET, so `next build` needs neither (task 008).
  const requestHeaders = await headers();
  return getAuth().api.getSession({ headers: requestHeaders });
}

/**
 * Like getSession(), but an error (database down, variables missing…) means "logged out" instead of breaking the
 * page; it is logged with `label`. For parts of a page that must keep working: the header button, the marks.
 */
export async function getSessionOrNull(label: string) {
  // headers() OUTSIDE the try: at build time it rejects on purpose ("render this part per request"); a catch would
  // swallow that signal and log it as an error.
  const requestHeaders = await headers();
  try {
    return await getAuth().api.getSession({ headers: requestHeaders });
  } catch (err) {
    console.error(`[${label}] getSession failed`, err instanceof Error ? err.message : err);
    return null;
  }
}
