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
import { usePreview } from "@/components/artist-preview";
// the i18n router adds the language in front of href: "/events/ab%3A1" → "/fr/events/ab%3A1" (task 019)
import { useRouter } from "@/i18n/navigation";
import { track } from "@/lib/analytics";

/** The card's <li>: a tap anywhere opens the event's preview (task 035; "More info" and the title open the details), except on its own links and buttons (play, event link,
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
  const openPreview = usePreview(); // null outside the list's <PreviewProvider>
  return (
    <li
      className={`cursor-pointer ${className}`}
      onClick={(e) => {
        // the tap was on a link or a button inside the card: that element handles it;
        // or in the buttons column, next to a button (a missed tap): do nothing
        if ((e.target as Element).closest("a, button, [data-card-actions]")) return;
        // the user dragged to select text (e.g. to copy the venue): not a tap
        if (window.getSelection()?.toString()) return;
        if (openPreview) {
          track("preview", { event: eventId, place: "card" });
          openPreview.open(eventId);
          return;
        }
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

/** "More info": the event's details (the overlay of task 014). In the preview pop-up it closes the pop-up first.
 *  `icon`: an ⓘ icon only (the card's title line, right of the eye), 20px like the heart and the eye. */
export function MoreInfoButton({
  eventId,
  href,
  place,
  icon = false,
}: {
  eventId: string;
  href: string;
  place: "card" | "preview";
  icon?: boolean;
}) {
  const t = useTranslations("card");
  const router = useRouter();
  const preview = usePreview();
  return (
    <button
      type="button"
      onClick={() => {
        if (place === "preview") preview?.close();
        router.push(href, { scroll: false });
      }}
      data-track="event-open"
      data-track-event={eventId}
      data-track-place={icon ? `${place}-icon` : place}
      aria-label={icon ? t("moreInfo") : undefined}
      title={icon ? t("moreInfo") : undefined}
      className={
        icon
          ? "inline-flex h-6 shrink-0 items-center justify-center text-zinc-400 transition-colors hover:text-zinc-900 dark:hover:text-zinc-100"
          : "inline-flex h-9 w-24 shrink-0 items-center justify-center rounded-full border border-zinc-300 text-sm font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-900"
      }
    >
      {icon ? <InfoIcon /> : t("moreInfo")}
    </button>
  );
}

/** ⓘ: a circle with an "i", drawn like the eye and the heart (stroke 2). */
function InfoIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9.5" />
      <path d="M12 11v6M12 7.5v.01" />
    </svg>
  );
}
