"use client";
// The buttons of task 028: "seen" (since 2026-12-16 a corner of the card's image) and "interested" (per event), thumbs up / down (per artist).
// Optimistic: a tap changes the button at once (marks-context.tsx), then the Server Action saves it; if saving
// fails, the button goes back to what it was. Logged out (decision 7): the same buttons, a tap goes to the login
// page (and back here after logging in); nothing is saved.
// Task 036: lucide icons (the same as in the "show" filter), no hand-drawn SVGs.
import { EyeIcon, HeartIcon, SparklesIcon, ThumbsDownIcon, ThumbsUpIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { startTransition, useLayoutEffect, useRef, useState } from "react";
import { setArtistReactionAction, setInterestedAction, setSeenAction } from "@/app/[locale]/events/actions";
import { loginHref } from "@/components/login-button";
import { useRouter } from "@/i18n/navigation";
import { track } from "@/lib/analytics";
import type { EventMark, Reaction } from "@/lib/marks/types";
import { artistMatchKey, YOUR_ARTISTS_LIMITS } from "@/lib/your-artists/names";
import { useArtistReaction, useEventMark, useEventMarks } from "./marks-context";

/** Runs the save in a transition; on error, puts the previous state back. Logged out: to the login page. */
function useSave(loggedIn: boolean) {
  const router = useRouter();
  // the plain startTransition (not the useTransition hook): no button shows a "pending" state, so a hook (and its
  // state) per button, ~4 per card, was unused weight (code review, task 032)
  return (apply: () => void, undo: () => void, save: () => Promise<void>) => {
    if (!loggedIn) {
      router.push(loginHref());
      return;
    }
    apply();
    startTransition(async () => {
      try {
        await save();
      } catch (err) {
        console.error("[marks] not saved", err);
        undo();
      }
    });
  };
}

/** The two event toggles (heart, eye): icon only, as wide as the icon. Default: 24px icon, 36px tall; `small` (next
 *  to the title, on the card and in the details): 20px icon, 24px tall, in a row as tall as the title's line. */
const icon = "inline-flex h-9 shrink-0 items-center justify-center transition-colors";
const iconSmall = "inline-flex h-6 shrink-0 items-center justify-center transition-colors";

/** Feature 002 (M20): on a phone (below 640px), an invisible 44 × 44px tap area centred on the button (a `::before`
 *  pseudo-element: it belongs to the button, so a tap on it is a tap on the button); the icon keeps its size.
 *  From 640px: nothing, a mouse is precise. The two thumbs touch each other: their areas are not centred, each one
 *  grows away from the other thumb (Left / Right), so they don't overlap. */
const tapAreaBase =
  "relative max-sm:before:absolute max-sm:before:top-1/2 max-sm:before:size-11 max-sm:before:-translate-y-1/2";
const tapArea = `${tapAreaBase} max-sm:before:left-1/2 max-sm:before:-translate-x-1/2`;
const tapAreaLeft = `${tapAreaBase} max-sm:before:right-0`;
const tapAreaRight = `${tapAreaBase} max-sm:before:left-0`;

interface EventButtonProps {
  eventId: string;
  title: string;
  initial: EventMark;
  loggedIn: boolean;
  /** extra tap area, e.g. "pl-3"; default: none, as wide as the icon */
  className?: string;
  /** smaller, for the card's title line */
  small?: boolean;
}

/**
 * "Seen" toggle (decision 2), since 2026-12-16 (phone feedback 6) the bottom-left corner of the card's image instead
 * of an eye button: seen → a teal triangle with a white eye; not seen (new, 2026-12-17) → a triangle in the page's
 * background colour (white / dark) with sparkles in the text colour (dark / white). A tap on the corner
 * (a 56px square, more than a finger) toggles it; hovering shows what a tap does (the `title` tooltip). Inside the
 * image's box (event-card.tsx), which is `relative`. It applies to every date of the show (lib/marks/same-show.ts). Logged out: nothing (there is no "seen" without an account).
 */
export function SeenCorner({ eventId, title, initial, loggedIn }: Omit<EventButtonProps, "className" | "small">) {
  const t = useTranslations("marks");
  const [mark, setMark] = useEventMark(eventId, initial);
  const { setOthers } = useEventMarks();
  const save = useSave(loggedIn);
  if (!loggedIn) return null;
  const seen = mark.seen;
  const Icon = seen ? EyeIcon : SparklesIcon;
  return (
    <button
      type="button"
      data-seen={seen}
      aria-pressed={seen}
      aria-label={t("seenLabel", { title })}
      title={seen ? t("markNotSeen") : t("markSeen")}
      onClick={() => {
        track("seen", { event: eventId, on: !seen, loggedIn });
        save(
          () => setMark({ seen: !seen }),
          () => setMark({ seen }),
          async () => setOthers(eventId, await setSeenAction(eventId, !seen), !seen),
        );
      }}
      className="group/seen absolute bottom-0 left-0 z-10 size-14 cursor-pointer"
    >
      {/* the triangle: the square's lower-left half (clip-path), cut out of the image: the brand teal when seen, the
          page's background when new (the card and the preview pop-up are both on bg-background) */}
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

/**
 * "Interested" toggle (decision 4): a heart, outlined when off, filled red when on. Icon only, left of the "seen"
 * eye; on the card, right after the title (event-card.tsx).
 */
export function InterestedButton({ eventId, title, initial, loggedIn, className = "", small = false }: EventButtonProps) {
  const t = useTranslations("marks");
  const [mark, setMark] = useEventMark(eventId, initial);
  const save = useSave(loggedIn);
  const interested = mark.interested;
  return (
    <button
      type="button"
      aria-pressed={interested}
      aria-label={t("interestedLabel", { title })}
      title={t("interested")}
      onClick={() => {
        track("interested", { event: eventId, on: !interested, loggedIn });
        save(
          () => setMark({ interested: !interested }),
          () => setMark({ interested }),
          () => setInterestedAction(eventId, !interested),
        );
      }}
      className={`${small ? iconSmall : icon} ${tapArea} ${className} ${interested ? "text-red-600" : "text-zinc-400 hover:text-red-600"}`}
    >
      <HeartIcon aria-hidden="true" fill={interested ? "currentColor" : "none"} className={small ? "size-5" : "size-6"} />
    </button>
  );
}

/**
 * Thumbs up / down right of an artist name (decision 3): one or the other, the tapped one is highlighted, tapping it
 * again clears it. Disliking the artist also marks their upcoming events as seen (feature 004, M10): `event`, the one
 * on this card, at once; the others when the server has answered which ones (not the interested ones, nor those where
 * a liked artist plays too). Clearing the dislike doesn't un-see them. At the limit of artists the thumb goes back and a message says why (M13).
 */
export function ArtistThumbs({
  name,
  initial,
  loggedIn,
  event,
}: {
  name: string;
  initial: Reaction | null;
  loggedIn: boolean;
  event: { id: string; initial: EventMark };
}) {
  const t = useTranslations("marks");
  const [reaction, setReaction] = useArtistReaction(artistMatchKey(name), initial);
  const [mark, setMark] = useEventMark(event.id, event.initial);
  const { setOthers } = useEventMarks();
  const save = useSave(loggedIn);
  const [tooMany, setTooMany] = useState(false);

  function tap(target: Reaction) {
    const next = reaction === target ? null : target; // tapping the highlighted one clears it
    const seeEvent = next === "dislike" && !mark.seen;
    track(`${target}-artist`, { artist: name, on: next !== null, loggedIn });
    const undo = () => {
      setReaction(reaction);
      if (seeEvent) setMark({ seen: false });
    };
    save(
      () => {
        setTooMany(false);
        setReaction(next);
        if (seeEvent) setMark({ seen: true });
      },
      undo,
      async () => {
        const seen = await setArtistReactionAction(name, next, event.id);
        if (seen === "tooMany") {
          undo();
          setTooMany(true);
        } else setOthers(event.id, seen, true);
      },
    );
  }

  const thumb = "inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors";
  return (
    // no gap: the two 28px thumbs touch, on every screen size (M20)
    <span className="inline-flex shrink-0 items-center align-middle">
      <button
        type="button"
        aria-pressed={reaction === "like"}
        aria-label={t("likeLabel", { name })}
        title={t("likeLabel", { name })}
        onClick={() => tap("like")}
        className={`${thumb} ${tapAreaLeft} ${reaction === "like" ? "bg-blue-600 text-white" : "text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"}`}
      >
        <ThumbsUpIcon aria-hidden="true" className="size-4" />
      </button>
      <button
        type="button"
        aria-pressed={reaction === "dislike"}
        aria-label={t("dislikeLabel", { name })}
        title={t("dislikeLabel", { name })}
        onClick={() => tap("dislike")}
        className={`${thumb} ${tapAreaRight} ${reaction === "dislike" ? "bg-red-600 text-white" : "text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"}`}
      >
        <ThumbsDownIcon aria-hidden="true" className="size-4" />
      </button>
      {tooMany && <TooManyArtistsMessage onClose={() => setTooMany(false)} />}
    </span>
  );
}

/**
 * The limit message (feature 004, M13) at the bottom of the screen, until the next tap or Escape. The browser's own
 * popover: it shows above everything, the preview's <dialog> included, where a message elsewhere in the page would be
 * hidden and not read. role="alert": screen readers read it, the focus stays on the thumb.
 */
function TooManyArtistsMessage({ onClose }: { onClose: () => void }) {
  const t = useTranslations("yourArtists");
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => ref.current?.showPopover(), []);
  return (
    <span
      ref={ref}
      popover="auto"
      role="alert"
      data-card-actions // a tap on the message doesn't open the card's preview (event-card-opener.tsx)
      onToggle={(e) => e.newState === "closed" && onClose()}
      className="fixed inset-auto bottom-20 left-1/2 m-0 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 cursor-default rounded-lg border bg-background px-4 py-3 text-sm text-destructive shadow-lg"
    >
      {t("tooMany", { max: YOUR_ARTISTS_LIMITS.artists })}
    </span>
  );
}

/**
 * Task 035: showing an event in the preview pop-up marks it as seen (the user looked at it). Returns the function to
 * call with the event shown. Logged out: nothing (no trip to the login page for a preview). Already seen: nothing.
 * Saving fails: the event goes back to not seen.
 */
export function useMarkSeen(loggedIn: boolean): (eventId: string, initial: EventMark) => void {
  const marks = useEventMarks();
  return (eventId, initial) => {
    if (!loggedIn || marks.read(eventId, initial).seen) return;
    track("seen", { event: eventId, on: true, loggedIn, via: "preview" });
    marks.set(eventId, { seen: true });
    startTransition(async () => {
      try {
        marks.setOthers(eventId, await setSeenAction(eventId, true), true);
      } catch (err) {
        console.error("[marks] not saved", err);
        marks.set(eventId, { seen: false });
      }
    });
  };
}
