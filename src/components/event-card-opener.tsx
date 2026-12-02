"use client";
// Opening the details overlay (task 014) from an event card: a tap anywhere on the card, or the title.
//
// Why router.push() and not a <Link>: a <Link> is an <a href>. Tapped before React has hydrated the page (the list
// is long, that can take seconds), the browser follows the href like any link: a full page load of /events/<id>
// instead of the overlay, and Back then reloads the whole list. The card and the title have no href, so there is
// nothing for the browser to follow; React 19 records a click that happens before hydration and replays it once
// the component is hydrated, and only then router.push() runs (a client-side navigation, which the @modal slot
// intercepts → overlay).
import { useTranslations } from "next-intl";
// the i18n router adds the language in front of href: "/events/ab%3A1" → "/fr/events/ab%3A1" (task 019)
import { useRouter } from "@/i18n/navigation";
import { track } from "@/lib/analytics";

/** The card's <li>: a tap anywhere opens the details, except on its own links and buttons (play, event link,
 *  seen, interested, thumbs), which keep their action, and in the buttons column (`data-card-actions`), where a tap
 *  that just misses a button would otherwise open the details. `className` is the card's styling (event-card.tsx). */
export function EventCardItem({
  eventId,
  href,
  className,
  children,
}: {
  eventId: string;
  href: string;
  className: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  return (
    <li
      className={`cursor-pointer ${className}`}
      onClick={(e) => {
        // the tap was on a link or a button inside the card: that element handles it;
        // or in the buttons column, next to a button (a missed tap): do nothing
        if ((e.target as Element).closest("a, button, [data-card-actions]")) return;
        // the user dragged to select text (e.g. to copy the venue): not a tap
        if (window.getSelection()?.toString()) return;
        // task 034: a call, not data-track on the <li>: a missed tap in the buttons column must not count
        track("event-open", { event: eventId });
        // scroll: false → don't jump to the top of the list when the overlay opens
        router.push(href, { scroll: false });
      }}
    >
      {children}
    </li>
  );
}

/** The title, as a button: the way in for keyboard and screen-reader users (a <li> isn't focusable). */
export function EventTitleButton({ eventId, href, title }: { eventId: string; href: string; title: string }) {
  const t = useTranslations("card");
  const router = useRouter();
  return (
    <button
      type="button"
      data-track="event-open"
      data-track-event={eventId}
      onClick={() => router.push(href, { scroll: false })}
      aria-label={t("infoLabel", { title })}
      className="text-left font-semibold hover:underline"
    >
      {title}
    </button>
  );
}
