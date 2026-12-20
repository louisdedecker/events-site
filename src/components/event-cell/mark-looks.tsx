// The mark buttons of the event cell, drawing only: "seen" (a corner of the image), "interested" (heart), thumbs up /
// down (artist). They get their state and what a tap does. The site: components/marks/mark-buttons.tsx (Server Actions,
// analytics); the chat's page: the MCP's marking tools.
import { EyeIcon, HeartIcon, SparklesIcon, ThumbsDownIcon, ThumbsUpIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import type { Reaction } from "@/lib/marks/types";
import { YOUR_ARTISTS_LIMITS } from "@/lib/your-artists/names";

/** Feature 002 (M20): on a phone (below 640px), an invisible 44 × 44px tap area centred on the button (a `::before`
 *  pseudo-element: it belongs to the button, so a tap on it is a tap on the button); the icon keeps its size.
 *  From 640px: nothing, a mouse is precise. The two thumbs touch each other: their areas are not centred, each one
 *  grows away from the other thumb (Left / Right), so they don't overlap. */
const tapAreaBase =
  "relative max-sm:before:absolute max-sm:before:top-1/2 max-sm:before:size-11 max-sm:before:-translate-y-1/2";
const tapArea = `${tapAreaBase} max-sm:before:left-1/2 max-sm:before:-translate-x-1/2`;
const tapAreaLeft = `${tapAreaBase} max-sm:before:right-0`;
const tapAreaRight = `${tapAreaBase} max-sm:before:left-0`;

/**
 * "Seen" toggle (task 028, decision 2), since 2026-12-16 (phone feedback 6) the bottom-left corner of the cell's image:
 * seen → a teal triangle with a white eye; not seen (new, 2026-12-17) → a triangle in the page's background colour
 * (white / dark) with sparkles in the text colour (dark / white). A tap on the corner (a 56px square, more than a
 * finger) toggles it; hovering shows what a tap does (the `title` tooltip). Inside the image's box (event-cell.tsx),
 * which is `relative`.
 */
export function SeenCornerLook({ title, seen, onToggle }: { title: string; seen: boolean; onToggle: () => void }) {
  const t = useTranslations("marks");
  const Icon = seen ? EyeIcon : SparklesIcon;
  return (
    <button
      type="button"
      data-seen={seen}
      aria-pressed={seen}
      aria-label={t("seenLabel", { title })}
      title={seen ? t("markNotSeen") : t("markSeen")}
      onClick={onToggle}
      className="group/seen absolute bottom-0 left-0 z-10 size-14 cursor-pointer"
    >
      {/* the triangle: the square's lower-left half (clip-path), cut out of the image: the brand teal when seen, the
          page's background when new (the cell and the preview are both on bg-background) */}
      <span
        aria-hidden="true"
        className={`absolute inset-0 [clip-path:polygon(0_0,0_100%,100%_100%)] ${seen ? "bg-primary" : "bg-background"}`}
      />
      <Icon
        aria-hidden="true"
        className={`absolute bottom-2 left-2 size-5 transition-transform group-hover/seen:scale-110 ${seen ? "text-white" : "text-foreground"}`}
      />
    </button>
  );
}

/** "Interested" toggle (task 028, decision 4): a heart, outlined when off, filled red when on. Icon only, right after
 *  the title: 20px, in a 24px row like the title's line. */
export function HeartLook({
  title,
  interested,
  onToggle,
}: {
  title: string;
  interested: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations("marks");
  return (
    <button
      type="button"
      aria-pressed={interested}
      aria-label={t("interestedLabel", { title })}
      title={t("interested")}
      onClick={onToggle}
      className={`inline-flex h-6 shrink-0 items-center justify-center transition-colors ${tapArea}  ${interested ? "text-red-600" : "text-zinc-400 hover:text-red-600"}`}
    >
      <HeartIcon aria-hidden="true" fill={interested ? "currentColor" : "none"} className="size-5" />
    </button>
  );
}

/** Thumbs up / down right of an artist's name (task 028, decision 3): the reaction's thumb is highlighted. `onTap` says
 *  which thumb; what it means (a tap on the highlighted one clears it) is the caller's. `children`: a message. */
export function ThumbsLook({
  name,
  reaction,
  onTap,
  children,
}: {
  name: string;
  reaction: Reaction | null;
  onTap: (thumb: Reaction) => void;
  children?: ReactNode;
}) {
  const t = useTranslations("marks");
  const thumb = "inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors";
  return (
    // no gap: the two 28px thumbs touch, on every screen size (M20)
    <span className="inline-flex shrink-0 items-center align-middle">
      <button
        type="button"
        aria-pressed={reaction === "like"}
        aria-label={t("likeLabel", { name })}
        title={t("likeLabel", { name })}
        onClick={() => onTap("like")}
        className={`${thumb} ${tapAreaLeft} ${reaction === "like" ? "bg-blue-600 text-white" : "text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"}`}
      >
        <ThumbsUpIcon aria-hidden="true" className="size-4" />
      </button>
      <button
        type="button"
        aria-pressed={reaction === "dislike"}
        aria-label={t("dislikeLabel", { name })}
        title={t("dislikeLabel", { name })}
        onClick={() => onTap("dislike")}
        className={`${thumb} ${tapAreaRight} ${reaction === "dislike" ? "bg-red-600 text-white" : "text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"}`}
      >
        <ThumbsDownIcon aria-hidden="true" className="size-4" />
      </button>
      {children}
    </span>
  );
}

/**
 * The limit message (feature 004, M13) at the bottom of the screen, until the next tap or Escape. The browser's own
 * popover: it shows above everything, the preview's <dialog> included, where a message elsewhere in the page would be
 * hidden and not read. role="alert": screen readers read it, the focus stays on the thumb.
 */
export function TooManyArtistsMessage({ onClose }: { onClose: () => void }) {
  const t = useTranslations("yourArtists");
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => ref.current?.showPopover(), []);
  return (
    <span
      ref={ref}
      popover="auto"
      role="alert"
      data-card-actions // a tap on the message doesn't open the preview (EventCellItem)
      onToggle={(e) => e.newState === "closed" && onClose()}
      className="fixed inset-auto bottom-20 left-1/2 m-0 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 cursor-default rounded-lg border bg-background px-4 py-3 text-sm text-destructive shadow-lg"
    >
      {t("tooMany", { max: YOUR_ARTISTS_LIMITS.artists })}
    </span>
  );
}
