// Runs before every page request (task 019; "proxy" is Next 16's new name for middleware).
// next-intl's middleware picks the language of a URL without one: /events → /fr/events when the browser prefers
// French (Accept-Language header), or the language chosen earlier (NEXT_LOCALE cookie, set on a language switch).
import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import { isAdminPath } from "./lib/admin/paths";
import { env } from "./lib/env";

const intl = createMiddleware(routing);

export default function proxy(request: NextRequest) {
  // feature 003, M11: no ADMIN_PASSWORD → the admin part doesn't exist. Checked here and not in the page: a page
  // that reads the environment per request has already started its answer (200) when it could call notFound().
  // The rewrite to a URL with no page gives a real 404 with the site's "not found" page.
  if (isAdminPath(request.nextUrl.pathname) && !env.adminPassword) {
    return NextResponse.rewrite(new URL("/en/admin-disabled", request.url), { status: 404 });
  }
  return intl(request);
}

export const config = {
  // every path except the API (/api/…), Next's own files (/_next/…) and files with an extension (favicon.ico, …)
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
