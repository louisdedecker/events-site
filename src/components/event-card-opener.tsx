"use client";
// A tap anywhere on an event card opens the list's preview pop-up at that event (task 035).
// Until 2026-12-16 the title and ⓘ opened the event's details: removed (docs/backlog.md), the preview is the one way in.
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { usePreview } from "@/components/artist-preview";
import { EventCellItem } from "@/components/event-cell/event-cell";
import { tagLook } from "@/components/event-cell/tag-look";
import { track } from "@/lib/analytics";

/** The card's <li>: a tap on it, not on its links and buttons (EventCellItem), opens the event's preview. */
export function EventCardItem({ eventId, children }: { eventId: string; children: React.ReactNode }) {
  const openPreview = usePreview(); // null outside the list's <PreviewProvider>
  return (
    <EventCellItem
      onTap={() => {
        if (!openPreview) return;
        // task 034: a call, not data-track on the <li>: a missed tap in the button line must not count
        track("preview", { event: eventId, place: "card" });
        openPreview.open(eventId);
      }}
    >
      {children}
    </EventCellItem>
  );
}

/** A tag of the card (2026-12-16): a link to the events with that tag ("/events?tag=Pop"). In the preview pop-up
 *  (the card's copy) the pop-up goes there and closes (PreviewControls.leave); anywhere else a plain link. */
export function TagLink({ tag, href }: { tag: string; href: string }) {
  const t = useTranslations("card");
  const preview = usePreview();
  return (
    <Link
      href={href}
      aria-label={t("tagLabel", { tag })}
      data-track="tag-link"
      data-track-tag={tag}
      onClick={(e) => {
        if (!preview || e.metaKey || e.ctrlKey || e.shiftKey) return; // a new tab: the browser's own way
        e.preventDefault();
        preview.leave(href);
      }}
      className={`${tagLook} hover:bg-primary hover:text-primary-foreground`}
    >
      {tag}
    </Link>
  );
}
