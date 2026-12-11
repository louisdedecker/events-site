"use client";
// The site's title on the left of the top bar, in the site's language: "Events in Belgium", or the category
// filter's ("Concerts in Belgium", "Concerts en Belgique", "Concerten in België"). A Client Component: it reads the URL's ?category= (useSearchParams), so it follows the filter at once,
// also when the filter bar changes it without a page load. Rendered inside a <Suspense> (site-header.tsx): reading
// the query string is request data, the static shell shows the fallback ("Events in Belgium") until it is known.
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { siteTitleKey, type SiteTitleKey } from "@/lib/site-title";

export function SiteTitleLink({ title = "all" }: { title?: SiteTitleKey }) {
  const t = useTranslations("header");
  const tTitle = useTranslations("siteTitle");
  return (
    <Link href="/events" title={t("home")} data-track="home" className="text-base leading-tight font-semibold sm:text-lg">
      {tTitle(title)}
    </Link>
  );
}

export function SiteTitle() {
  const category = useSearchParams().get("category");
  return <SiteTitleLink title={siteTitleKey(category)} />;
}
