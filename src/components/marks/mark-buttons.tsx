"use client";
// The buttons of task 028: "seen" and "interested" (per event), thumbs up / down (per artist).
// Optimistic: a tap changes the button at once (marks-context.tsx), then the Server Action saves it; if saving
// fails, the button goes back to what it was. Logged out (decision 7): the same buttons, a tap goes to the login
// page (and back here after logging in); nothing is saved.
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { setArtistReactionAction, setInterestedAction, setSeenAction } from "@/app/[locale]/events/actions";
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

/** The two event toggles (heart, eye): icon only, no horizontal padding, as tall as the pills of the card (h-9). */
const icon = "inline-flex h-9 shrink-0 items-center justify-center transition-colors";

interface EventButtonProps {
  eventId: string;
  title: string;
  initial: EventMark;
  loggedIn: boolean;
}

/**
 * "Seen" toggle (decision 2): icon only, an open eye when not seen, a closed eye when seen; hovering shows what a tap
 * does ("Mark event as seen" / "… as not seen", the `title` tooltip). `data-seen` lets the card gray itself out with
 * CSS (event-card.tsx: `has-[[data-seen=true]]:…`), so the card stays a Server Component.
 */
export function SeenButton({ eventId, title, initial, loggedIn }: EventButtonProps) {
  const t = useTranslations("marks");
  const [mark, setMark] = useEventMark(eventId, initial);
  const save = useSave(loggedIn);
  const seen = mark.seen;
  const hint = seen ? t("markNotSeen") : t("markSeen");
  return (
    <button
      type="button"
      data-seen={seen}
      aria-pressed={seen}
      aria-label={t("seenLabel", { title })}
      title={hint}
      onClick={() =>
        save(
          () => setMark({ seen: !seen }),
          () => setMark({ seen }),
          () => setSeenAction(eventId, !seen),
        )
      }
      className={`${icon} ${seen ? "text-zinc-900 dark:text-zinc-100" : "text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"}`}
    >
      <EyeIcon closed={seen} />
    </button>
  );
}

/**
 * "Interested" toggle (decision 4): a heart, outlined when off, filled red when on. Icon only, no horizontal
 * padding (h-9 like the pills, as wide as the icon), left of the "seen" eye.
 */
export function InterestedButton({ eventId, title, initial, loggedIn }: EventButtonProps) {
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
      onClick={() =>
        save(
          () => setMark({ interested: !interested }),
          () => setMark({ interested }),
          () => setInterestedAction(eventId, !interested),
        )
      }
      className={`${icon} ${interested ? "text-red-600" : "text-zinc-400 hover:text-red-600"}`}
    >
      <HeartIcon filled={interested} />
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

/** Open eye; `closed`: the eye shut (an arc with lashes), for a seen event. */
function EyeIcon({ closed = false }: { closed?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {closed ? (
        <path d="M2 10s3.5 5 10 5 10-5 10-5M4.5 12.5 3 15M9 14.6 8.3 17.5M15 14.6l.7 2.9M19.5 12.5 21 15" />
      ) : (
        <>
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 21s-7.5-4.6-9.6-9.3C1 8.4 3 4.5 6.9 4.5c2.2 0 3.7 1.2 5.1 3 1.4-1.8 2.9-3 5.1-3 3.9 0 5.9 3.9 4.5 7.2C19.5 16.4 12 21 12 21z" />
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
