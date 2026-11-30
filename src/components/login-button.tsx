"use client";
// "Log in" in the top bar (task 013). Sends the current page along (?redirect=…), so the user comes back to it,
// filters included, after logging in. window.location is read at click time (not usePathname / useSearchParams),
// so the button stays part of the static page shell, like the language button.
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { withoutLocale } from "@/components/language-switcher";

export const headerButton =
  "inline-flex h-8 items-center rounded border border-zinc-300 px-3 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800";

export function LoginButton() {
  const t = useTranslations("header");
  const router = useRouter();
  return (
    <Link
      href="/login" // without JavaScript: plain link to the login page
      onClick={(e) => {
        e.preventDefault();
        const here = window.location.pathname + window.location.search;
        // already on the login page: don't send it to itself
        const redirect = withoutLocale(window.location.pathname, "").startsWith("/login") ? null : here;
        router.push(redirect ? `/login?redirect=${encodeURIComponent(redirect)}` : "/login");
      }}
      className={headerButton}
    >
      {t("login")}
    </Link>
  );
}
