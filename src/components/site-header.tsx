// The top bar of every page (task 019): the site's title on the left, a container on the right
// (language, then "Log in" / "Profile" from task 013). Same centred width as the page content.
import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { AccountButton } from "@/components/account-button";
import { LanguageSwitcher } from "@/components/language-switcher";
import { LoginButton } from "@/components/login-button";
import { Link } from "@/i18n/navigation";

export function SiteHeader() {
  const t = useTranslations("header");
  return (
    <header className="border-b border-zinc-200 dark:border-zinc-800">
      <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* the site's title, in English in every language; same text as the tab title in layout.tsx */}
        <Link
          href="/events"
          title={t("home")}
          data-track="home"
          className="text-base leading-tight font-semibold sm:text-lg"
        >
          Concerts in Belgium
        </Link>
        {/* shrink-0: on a phone the title may wrap, the buttons keep their size */}
        <div className="flex shrink-0 items-center gap-2">
          <LanguageSwitcher />
          {/* the session is per request: "Log in" shows in the static shell, replaced by "Profile" if logged in */}
          <Suspense fallback={<LoginButton />}>
            <AccountButton />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
