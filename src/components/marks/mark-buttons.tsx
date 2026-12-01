"use client";
// The buttons of task 028: "seen" and "will attend" (per event), thumbs up / down (per artist).
// Optimistic: a tap changes the button at once (marks-context.tsx), then the Server Action saves it; if saving
// fails, the button goes back to what it was. Logged out (decision 7): the same buttons, a tap goes to the login
// page (and back here after logging in); nothing is saved.
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { setArtistReactionAction, setAttendingAction, setSeenAction } from "@/app/[locale]/events/actions";
import { loginHref } from "@/components/login-button";
import { useRouter } from "@/i18n/navigation";
import { artistKey } from "@/lib/marks/artists";
import type { EventMark, Reaction } from "@/lib/marks/types";
import { useArtistReaction, useEventMark } from "./marks-context";

/** Runs the save in a transition; on error, puts the previous state back. Logged out: to the login page. */
function useSave(loggedIn: boolean) {
  const router = useRouter();
  const [, startTransition] = useTransition();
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

const pill =
  "inline-flex h-9 w-24 items-center justify-center gap-1 rounded-full border text-xs font-medium transition-colors";
const pillOff = "border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800";

interface EventButtonProps {
  eventId: string;
  title: string;
  initial: EventMark;
  loggedIn: boolean;
}

/**
 * "Seen" toggle (decision 2). `data-seen` lets the card gray itself out with CSS (event-card.tsx:
 * `has-[[data-seen=true]]:…`), so the card stays a Server Component.
 */
export function SeenButton({ eventId, title, initial, loggedIn }: EventButtonProps) {
  const t = useTranslations("marks");
  const [mark, setMark] = useEventMark(eventId, initial);
  const save = useSave(loggedIn);
  const seen = mark.seen;
  return (
    <button
      type="button"
      data-seen={seen}
      aria-pressed={seen}
      aria-label={t("seenLabel", { title })}
      onClick={() =>
        save(
          () => setMark({ seen: !seen }),
          () => setMark({ seen }),
          () => setSeenAction(eventId, !seen),
        )
      }
      className={`${pill} ${seen ? "border-zinc-800 bg-zinc-800 text-white dark:border-zinc-200 dark:bg-zinc-200 dark:text-zinc-900" : pillOff}`}
    >
      <EyeIcon /> {t("seen")}
    </button>
  );
}

/** "Will attend" toggle (decision 4): green when on. */
export function AttendButton({ eventId, title, initial, loggedIn }: EventButtonProps) {
  const t = useTranslations("marks");
  const [mark, setMark] = useEventMark(eventId, initial);
  const save = useSave(loggedIn);
  const attending = mark.attending;
  return (
    <button
      type="button"
      aria-pressed={attending}
      aria-label={t("attendLabel", { title })}
      onClick={() =>
        save(
          () => setMark({ attending: !attending }),
          () => setMark({ attending }),
          () => setAttendingAction(eventId, !attending),
        )
      }
      className={`${pill} ${attending ? "border-green-600 bg-green-600 text-white hover:bg-green-700" : pillOff}`}
    >
      {attending && <span aria-hidden="true">✓</span>} {t("attend")}
    </button>
  );
}

/**
 * Thumbs up / down right of an artist name (decision 3): one or the other, the tapped one is highlighted, tapping it
 * again clears it.
 */
export function ArtistThumbs({ name, initial, loggedIn }: { name: string; initial: Reaction | null; loggedIn: boolean }) {
  const t = useTranslations("marks");
  const [reaction, setReaction] = useArtistReaction(artistKey(name), initial);
  const save = useSave(loggedIn);

  function tap(target: Reaction) {
    const next = reaction === target ? null : target; // tapping the highlighted one clears it
    save(
      () => setReaction(next),
      () => setReaction(reaction),
      () => setArtistReactionAction(name, next),
    );
  }

  const thumb = "inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors";
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5 align-middle">
      <button
        type="button"
        aria-pressed={reaction === "like"}
        aria-label={t("likeLabel", { name })}
        title={t("likeLabel", { name })}
        onClick={() => tap("like")}
        className={`${thumb} ${reaction === "like" ? "bg-blue-600 text-white" : "text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"}`}
      >
        <ThumbIcon />
      </button>
      <button
        type="button"
        aria-pressed={reaction === "dislike"}
        aria-label={t("dislikeLabel", { name })}
        title={t("dislikeLabel", { name })}
        onClick={() => tap("dislike")}
        className={`${thumb} ${reaction === "dislike" ? "bg-red-600 text-white" : "text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"}`}
      >
        <ThumbIcon down />
      </button>
    </span>
  );
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

/** Thumbs up; `down` turns it upside down (same drawing, rotated). */
function ThumbIcon({ down = false }: { down?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-4 w-4 ${down ? "rotate-180" : ""}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 10v11H3V10h4z" />
      <path d="M7 10l4-8a3 3 0 0 1 3 3v4h5.5a2 2 0 0 1 2 2.3l-1.4 8A2 2 0 0 1 18.1 21H7" />
    </svg>
  );
}
