"use client";
// "Log in" in the top bar (task 013). Sends the current page along (?redirect=…), so the user comes back to it,
// filters included, after logging in. window.location is read at click time (not usePathname / useSearchParams),
// so the button stays part of the static page shell, like the language button.
import { UserIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { withoutLocale } from "@/components/language-switcher";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Task 036: the top bar's buttons are links styled as shadcn's outline Button (buttonVariants: just the classes).
 *  cn() (tailwind-merge) keeps one class per property: buttonVariants alone gives both `border-transparent` (base)
 *  and `border-border` (outline), and the CSS order, not the intent, would pick one. */
export const headerButton = cn(buttonVariants({ variant: "outline" }));

/**
 * "/login?redirect=<this page>": after logging in, the user comes back here. Read at click time (browser only).
 * Also used by the mark buttons of logged-out visitors (task 028).
 */
export function loginHref(): string {
  const here = window.location.pathname + window.location.search;
  // already on the login page: don't send it to itself. Connecting an AI app (feature 005): the request stays
  if (withoutLocale(window.location.pathname, "") === "/login" && window.location.search.includes("sig=")) {
    return `/login${window.location.search}`;
  }
  if (withoutLocale(window.location.pathname, "").startsWith("/login")) return "/login";
  return `/login?redirect=${encodeURIComponent(here)}`;
}

export function LoginButton() {
  const t = useTranslations("header");
  const router = useRouter();
  return (
    <Link
      href="/login" // without JavaScript: plain link to the login page
      onClick={(e) => {
        e.preventDefault();
        router.push(loginHref());
      }}
      data-track="login-open"
      aria-label={t("login")}
      // on a phone: the same icon button as the profile, the text ("Se connecter") leaves no room for the site's title
      className={cn(headerButton, "max-sm:size-8 max-sm:px-0")}
    >
      <UserIcon aria-hidden="true" className="sm:hidden" />
      <span className="max-sm:hidden">{t("login")}</span>
    </Link>
  );
}
