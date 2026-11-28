// The top bar of every page (task 00019): the site's title on the left, a container on the right
// (language now; the log-in button of task 00013 later). Same centred width as the page content.
import { useTranslations } from "next-intl";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Link } from "@/i18n/navigation";

export function SiteHeader() {
  const t = useTranslations("header");
  return (
    <header className="border-b border-zinc-200 dark:border-zinc-800">
      <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* working name, see "LATER - project name.md" */}
        <Link href="/events" title={t("home")} className="text-lg font-semibold">
          bel-events
        </Link>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
        </div>
      </div>
    </header>
  );
}
