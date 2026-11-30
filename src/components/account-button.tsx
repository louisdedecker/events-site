// The login part of the top bar (task 013): "Log in", or "Profile" once logged in.
// Reading the session needs the request's cookie, so this is rendered per request, inside a <Suspense> in
// site-header.tsx: the rest of the top bar stays in the static shell, and <LoginButton /> shows until this arrives.
import { getTranslations } from "next-intl/server";
import { LoginButton, headerButton } from "@/components/login-button";
import { Link } from "@/i18n/navigation";
import { getSession } from "@/lib/login/session";

export async function AccountButton() {
  let session = null;
  try {
    session = await getSession();
  } catch (err) {
    // database down, variables missing…: the site keeps working, logged out
    console.error("[auth] getSession failed", err instanceof Error ? err.message : err);
  }
  if (!session) return <LoginButton />;

  const t = await getTranslations("header");
  return (
    <Link href="/profile" title={session.user.email} className={headerButton}>
      {t("profile")}
    </Link>
  );
}
