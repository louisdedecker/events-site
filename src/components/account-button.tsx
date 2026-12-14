// The login part of the top bar (task 013): "Log in", or the profile icon once logged in.
// Reading the session needs the request's cookie, so this is rendered per request, inside a <Suspense> in
// site-header.tsx: the rest of the top bar stays in the static shell, and <LoginButton /> shows until this arrives.
import { UserIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { LoginButton } from "@/components/login-button";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import { getSessionOrNull } from "@/lib/login/session";

export async function AccountButton() {
  // database down, variables missing…: the site keeps working, logged out
  const session = await getSessionOrNull("auth");
  if (!session) return <LoginButton />;

  const t = await getTranslations("header");
  return (
    <Link
      href="/profile"
      aria-label={t("profile")}
      title={session.user.email}
      data-track="profile-open"
      className={cn(buttonVariants({ variant: "outline", size: "icon" }))}
    >
      <UserIcon aria-hidden="true" />
    </Link>
  );
}
