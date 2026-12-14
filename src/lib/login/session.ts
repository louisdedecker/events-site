// Who is logged in? (task 013) For server components and route handlers.
import { headers } from "next/headers";
import { connection } from "next/server";
import { cache } from "react";
import { getAuth } from "@/lib/login/auth";

/**
 * The session of the current request, looked up ONCE per request (code review, task 032).
 * cache() = React's per-request memo: the top bar (AccountButton) and the list (getViewer) both ask "who is
 * logged in?" during the same page render; without it, that is two lookups of the auth_sessions row in PostgreSQL.
 * The memo lives only as long as one request: the next visitor never gets this visitor's session.
 * Outside a render (Server Actions, route handlers) cache() simply calls the function every time.
 */
const loadSession = cache(async () => {
  // headers() = the request's headers, cookie included. It makes the component dynamic: wrap it in <Suspense>.
  // headers() FIRST: at build time it stops here (the part is rendered per request), before getAuth() reads
  // DATABASE_URL / BETTER_AUTH_SECRET, so `next build` needs neither (task 008).
  const requestHeaders = await headers();
  // connection(): wait for a real visitor. headers() alone isn't enough: Next.js also runs this code ahead of time,
  // with the cookies, to prefetch pages (partialPrefetching), and there Better Auth's `new Date()` (has the session
  // expired?) is an error ("unstable value `new Date()` while prerendering").
  await connection();
  return getAuth().api.getSession({ headers: requestHeaders });
});

/** The session of the current request (user + session), or null for an anonymous visitor. */
export async function getSession() {
  return loadSession();
}

/**
 * Like getSession(), but an error (database down, variables missing…) means "logged out" instead of breaking the
 * page; it is logged with `label`. For parts of a page that must keep working: the header button, the marks.
 */
export async function getSessionOrNull(label: string) {
  // headers() and connection() OUTSIDE the try: at build time they reject on purpose ("render this part per
  // request"); a catch would swallow that signal and log it as an error. (Both are free once the request is there.)
  await headers();
  await connection();
  try {
    return await loadSession();
  } catch (err) {
    console.error(`[${label}] getSession failed`, err instanceof Error ? err.message : err);
    return null;
  }
}
