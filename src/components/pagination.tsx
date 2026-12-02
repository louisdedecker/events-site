// Previous / next links under the /events list (task 012). Each one is the current URL with only `page` changed,
// so the filters (q, category, venue, per_page) are kept. Task 019: the i18n Link (an <a> that also works without
// JavaScript) adds the language in front: "/events?page=2" → "/fr/events?page=2".
import { useTranslations } from "next-intl";
import { NextButton } from "@/components/marks/next-button";
import { Link } from "@/i18n/navigation";
import type { EventMark } from "@/lib/marks/types";

interface Props {
  params: URLSearchParams; // the current query string
  page: number;
  pageCount: number;
  /** Logged-in user (task 028): "Next" asks whether to mark the events of this page as seen. */
  confirmNext?: { events: Record<string, EventMark>; stayOnPage: boolean };
}

function hrefFor(params: URLSearchParams, page: number): string {
  const next = new URLSearchParams(params); // copy: don't change the caller's object
  if (page === 1) next.delete("page"); // page 1 = the plain URL
  else next.set("page", String(page));
  const qs = next.toString();
  return qs ? `/events?${qs}` : "/events";
}

export function Pagination({ params, page, pageCount, confirmNext }: Props) {
  const t = useTranslations("pagination");
  if (pageCount <= 1) return null;
  const link = "rounded border border-zinc-300 px-3 py-1 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900";
  const off = "rounded border border-zinc-200 px-3 py-1 text-zinc-400 dark:border-zinc-800";

  return (
    <nav aria-label={t("label")} className="my-4 flex items-center justify-between text-sm">
      {page > 1 ? <Link href={hrefFor(params, page - 1)} data-track="previous" className={link}>{t("previous")}</Link> : <span className={off}>{t("previous")}</span>}
      <span className="text-zinc-500">{t("page", { page, pageCount })}</span>
      {page >= pageCount ? (
        <span className={off}>{t("next")}</span>
      ) : confirmNext ? (
        <NextButton href={hrefFor(params, page + 1)} stayOnPage={confirmNext.stayOnPage} page={confirmNext.events} className={link} />
      ) : (
        <Link href={hrefFor(params, page + 1)} data-track="next" className={link}>{t("next")}</Link>
      )}
    </nav>
  );
}
