"use client";
// The language button in the top bar (task 019): EN / FR / NL. Switching keeps the page and its filters:
// /fr/events?q=jazz → /nl/events?q=jazz. The event texts follow, since the URL's language is also the language
// the events are shown in.
// Task 036: shadcn's Select.
import { useLocale, useTranslations } from "next-intl";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { track } from "@/lib/analytics";

/** "/fr/events/ab%3A1", "?q=x" → "/events/ab%3A1?q=x": the current URL without its language prefix. */
export function withoutLocale(pathname: string, search: string): string {
  const rest = pathname.replace(/^\/[a-z]{2}(?=\/|$)/, "");
  return `${rest || "/"}${search}`;
}

export function LanguageSwitcher() {
  const t = useTranslations("header");
  const locale = useLocale();
  const router = useRouter();

  return (
    <Select
      value={locale}
      // window.location is read at the moment of the change (not with usePathname/useSearchParams): this way the
      // top bar stays part of the static page shell, it doesn't wait for the request's URL.
      // router.replace(…, { locale }) puts the new language in front; replace: Back doesn't go to the old language
      onValueChange={(to) => {
        track("language", { from: locale, to });
        router.replace(withoutLocale(window.location.pathname, window.location.search), { locale: to });
      }}
    >
      <SelectTrigger aria-label={t("language")}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" align="end" className="min-w-0">
        {routing.locales.map((l) => (
          <SelectItem key={l} value={l}>
            {l.toUpperCase()}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
