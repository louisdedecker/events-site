// Runs before every page request (task 00019; "proxy" is Next 16's new name for middleware).
// next-intl's middleware picks the language of a URL without one: /events → /fr/events when the browser prefers
// French (Accept-Language header), or the language chosen earlier (NEXT_LOCALE cookie, set on a language switch).
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

export default createMiddleware(routing);

export const config = {
  // every path except the API (/api/…), Next's own files (/_next/…) and files with an extension (favicon.ico, …)
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
