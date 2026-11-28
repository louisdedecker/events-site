// next-intl's per-request configuration (task 019): which language, which strings. The plugin in next.config.ts
// points next-intl to this file. Every useTranslations() / getTranslations() ends up here.
import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
// `locale` = the value of the [locale] folder above the root layout (a "root param", Next 16). Reading it here,
// instead of next-intl's default (a request header), keeps the pages static: the language is part of the URL.
import { locale as rootLocale } from "next/root-params";
import { routing } from "./routing";

export default getRequestConfig(async () => {
  const requested = await rootLocale();
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  return {
    locale,
    // translations/<locale>.json: only the requested language is loaded
    messages: (await import(`../../translations/${locale}.json`)).default,
    // dates and times are shown in Belgian time, wherever the server runs (Coolify containers run in UTC)
    timeZone: "Europe/Brussels",
  };
});
