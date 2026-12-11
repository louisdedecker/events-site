// Previous / next links under the /events list (task 012). Each one is the current URL with only `page` changed,
// so the filters (q, category, venue, per_page) are kept. Task 019: the i18n Link (an <a> that also works without
// JavaScript) adds the language in front: "/events?page=2" → "/fr/events?page=2".
// Task 036: the links look like shadcn's outline Button (buttonVariants: its classes, on a <Link>).
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MarkPageSeenButton } from "@/components/marks/mark-page-seen-button";
import { Link } from "@/i18n/navigation";
import type { EventMark } from "@/lib/marks/types";

interface Props {
  params: URLSearchParams; // the current query string
  page: number;
  pageCount: number;
  /** Logged-in user (task 028): a "Mark all events as seen" button left of "Next" (also when there is one page). */
  markSeen?: { events: Record<string, EventMark>; refresh: boolean };
}

/** The list's URL for `page` (the current filters kept). Also used for the preview pop-up's arrows (page.tsx). */
export function hrefFor(params: URLSearchParams, page: number): string {
  const next = new URLSearchParams(params); // copy: don't change the caller's object
  if (page === 1) next.delete("page"); // page 1 = the plain URL
  else next.set("page", String(page));
  const qs = next.toString();
  return qs ? `/events?${qs}` : "/events";
}

export function Pagination({ params, page, pageCount, markSeen }: Props) {
  const t = useTranslations("pagination");
  const link = cn(buttonVariants({ variant: "outline" })); // cn: one class per property (see login-button.tsx)
  // no previous / next page: the same look, grayed out like a disabled shadcn Button
  const off = `${link} pointer-events-none opacity-50`;
  const markButton = markSeen && <MarkPageSeenButton page={markSeen.events} refresh={markSeen.refresh} />;
  if (pageCount <= 1) return markButton ? <nav className="my-4 flex justify-end text-sm">{markButton}</nav> : null;

  return (
    <nav aria-label={t("label")} className="my-4 flex flex-wrap items-center justify-between gap-2 text-sm">
      {page > 1 ? <Link href={hrefFor(params, page - 1)} data-track="previous" className={link}>{t("previous")}</Link> : <span aria-disabled="true" className={off}>{t("previous")}</span>}
      <span className="text-muted-foreground">{t("page", { page, pageCount })}</span>
      <span className="flex items-center gap-2">
        {markButton}
        {page >= pageCount ? (
          <span aria-disabled="true" className={off}>{t("next")}</span>
        ) : (
          <Link href={hrefFor(params, page + 1)} data-track="next" className={link}>{t("next")}</Link>
        )}
      </span>
    </nav>
  );
}
