// The top bar of every page (task 019): the site's title on the left, a container on the right
// (language, light / dark, then "Log in" or the profile icon from task 013). Same centred width as the page content.
import { Suspense } from "react";
import { AccountButton } from "@/components/account-button";
import { LanguageSwitcher } from "@/components/language-switcher";
import { LoginButton } from "@/components/login-button";
import { SiteTitle, SiteTitleLink } from "@/components/site-title";
import { ThemeButton } from "@/components/theme-button";

export function SiteHeader() {
  return (
    <header className="border-b border-zinc-200 dark:border-zinc-800">
      <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* the site's title, in English in every language: "Events in Belgium", or the category filter's
            ("Concerts in Belgium"); the same text as the browser tab (events/page.tsx) */}
        <Suspense fallback={<SiteTitleLink />}>
          <SiteTitle />
        </Suspense>
        {/* shrink-0: on a phone the title may wrap, the buttons keep their size */}
        <div className="flex shrink-0 items-center gap-2">
          <LanguageSwitcher />
          <ThemeButton />
          {/* the session is per request: "Log in" shows in the static shell, replaced by the profile icon if logged in */}
          <Suspense fallback={<LoginButton />}>
            <AccountButton />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
