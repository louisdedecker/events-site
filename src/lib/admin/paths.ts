// Which URLs are the admin part (feature 003, M11): /admin, /<lang>/admin and anything below them.
// Used by the proxy (src/proxy.ts) to answer 404 when ADMIN_PASSWORD isn't set.
import { routing } from "@/i18n/routing";

const ADMIN_PATH = new RegExp(`^(/(${routing.locales.join("|")}))?/admin(/.*)?$`);

export function isAdminPath(pathname: string): boolean {
  return ADMIN_PATH.test(pathname);
}
