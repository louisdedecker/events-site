"use client";
// A tap anywhere on an event card opens the list's preview pop-up at that event (task 035).
// Until 2026-12-16 the title and ⓘ opened the event's details: removed (docs/backlog.md), the preview is the one way in.
// Keyboard and screen-reader users open it with the card's ▶ Preview button (a <li> isn't focusable).
import { Link } from "@/i18n/navigation";
import { usePreview } from "@/components/artist-preview";
import { track } from "@/lib/analytics";

/** The card's <li>: a tap anywhere opens the event's preview, except on its own links and buttons (play, event link,
 *  seen, interested, thumbs), which keep their action, and in the button line (`data-card-actions`), where a tap
 *  that just misses a button would otherwise open the preview. `className` is the card's styling (event-card.tsx). */
export function EventCardItem({
  eventId,
  className,
  children,
}: {
  eventId: string;
  className: string;
  children: React.ReactNode;
}) {
  const openPreview = usePreview(); // null outside the list's <PreviewProvider>
  return (
    <li
      className={`cursor-pointer ${className}`}
      onClick={(e) => {
        // the tap was on a link or a button inside the card: that element handles it;
        // or in the button line, next to a button (a missed tap): do nothing
        if ((e.target as Element).closest("a, button, [data-card-actions]")) return;
        // the user dragged to select text (e.g. to copy the venue): not a tap
        if (window.getSelection()?.toString()) return;
        if (!openPreview) return;
        // task 034: a call, not data-track on the <li>: a missed tap in the button line must not count
        track("preview", { event: eventId, place: "card" });
        openPreview.open(eventId);
      }}
    >
      {children}
    </li>
  );
}

/** A tag of the card (2026-12-16): a link to the events with that tag ("/events?tag=Pop"). In the preview pop-up
 *  (the card's copy) the pop-up goes there and closes (PreviewControls.leave); anywhere else a plain link. */
export function TagLink({ tag, href, label }: { tag: string; href: string; label: string }) {
  const preview = usePreview();
  return (
    <Link
      href={href}
      aria-label={label}
      data-track="tag-link"
      data-track-tag={tag}
      onClick={(e) => {
        if (!preview || e.metaKey || e.ctrlKey || e.shiftKey) return; // a new tab: the browser's own way
        e.preventDefault();
        preview.leave(href);
      }}
      className="inline-flex h-5 items-center rounded-full bg-secondary px-2 text-[11px] leading-none text-secondary-foreground hover:bg-primary hover:text-primary-foreground"
    >
      {tag}
    </Link>
  );
}
