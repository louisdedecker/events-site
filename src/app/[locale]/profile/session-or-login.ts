// The login check of every settings tab (feature 008, M1). In each page, not in the layout: a layout is not rendered
// again when moving between its pages, so a check there could be skipped.
import { redirect } from "@/i18n/navigation";
import { getSession } from "@/lib/login/session";

type Session = NonNullable<Awaited<ReturnType<typeof getSession>>>;

/** The session; not logged in: to the login page, coming back to `path` (the tab, without the language) afterwards. */
export async function sessionOrLogin(locale: string, path: string): Promise<Session> {
  const session = await getSession();
  if (!session) return redirect({ href: `/login?redirect=${encodeURIComponent(`/${locale}${path}`)}`, locale });
  return session;
}
