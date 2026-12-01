"use client";
// The "info" button of an event card (task 015). It opens the details overlay above the list (task 014).
//
// Why a <button> + router.push() and not a <Link>: a <Link> is an <a href>. Tapped before React has hydrated
// the page (the list is long, that can take seconds), the browser follows the href like any link: a full page
// load of /events/<id> instead of the overlay, and Back then reloads the whole list. A <button> has no default
// action, so there is nothing for the browser to follow; React 19 records a click that happens before
// hydration and replays it once this button is hydrated, and only then router.push() runs (a client-side
// navigation, which the @modal slot intercepts → overlay).
import { useTranslations } from "next-intl";
// the i18n router adds the language in front of href: "/events/ab%3A1" → "/fr/events/ab%3A1" (task 019)
import { useRouter } from "@/i18n/navigation";

export function EventInfoButton({ href, title }: { href: string; title: string }) {
  const t = useTranslations("card");
  const router = useRouter();
  return (
    <button
      type="button"
      // scroll: false → don't jump to the top of the list when the overlay opens
      onClick={() => router.push(href, { scroll: false })}
      aria-label={t("infoLabel", { title })}
      className="inline-flex h-9 w-24 shrink-0 items-center justify-center rounded-full border border-zinc-300 text-sm font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-900"
    >
      {t("info")}
    </button>
  );
}

/** The card's thumbnail (task 028 follow-up): tapping it opens the same details overlay as the "info" button.
 *  A <button> for the same reason as above. tabIndex -1 + aria-hidden: keyboard and screen-reader users already
 *  have the "info" button, so the thumbnail doesn't add a duplicate stop. */
export function EventInfoThumbnail({ href, children }: { href: string; children: React.ReactNode }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => router.push(href, { scroll: false })}
      tabIndex={-1}
      aria-hidden="true"
      className="shrink-0 cursor-pointer"
    >
      {children}
    </button>
  );
}
