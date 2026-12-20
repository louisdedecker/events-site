"use client";
// The buttons of task 028: "seen" (since 2026-12-16 a corner of the card's image) and "interested" (per event), thumbs up / down (per artist).
// Optimistic: a tap changes the button at once (marks-context.tsx), then the Server Action saves it; if saving
// fails, the button goes back to what it was. Logged out (decision 7): the same buttons, a tap goes to the login
// page (and back here after logging in); nothing is saved.
// What they look like: event-cell/mark-looks.tsx, shared with the chat's cards (feature 005).
import { startTransition, useState } from "react";
import { setArtistReactionAction, setInterestedAction, setSeenAction } from "@/app/[locale]/events/actions";
import { HeartLook, SeenCornerLook, ThumbsLook, TooManyArtistsMessage } from "@/components/event-cell/mark-looks";
import { loginHref } from "@/components/login-button";
import { useRouter } from "@/i18n/navigation";
import { track } from "@/lib/analytics";
import type { EventMark, Reaction } from "@/lib/marks/types";
import { artistMatchKey } from "@/lib/your-artists/names";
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

interface EventButtonProps {
  eventId: string;
  title: string;
  initial: EventMark;
  loggedIn: boolean;
}

/** "Seen" toggle (decision 2), the bottom-left corner of the card's image. It applies to every date of the show
 *  (lib/marks/same-show.ts). Logged out: nothing (there is no "seen" without an account). */
export function SeenCorner({ eventId, title, initial, loggedIn }: EventButtonProps) {
  const [mark, setMark] = useEventMark(eventId, initial);
  const { setOthers } = useEventMarks();
  const save = useSave(loggedIn);
  if (!loggedIn) return null;
  const seen = mark.seen;
  return (
    <SeenCornerLook
      title={title}
      seen={seen}
      onToggle={() => {
        track("seen", { event: eventId, on: !seen, loggedIn });
        save(
          () => setMark({ seen: !seen }),
          () => setMark({ seen }),
          async () => setOthers(eventId, await setSeenAction(eventId, !seen), !seen),
        );
      }}
    />
  );
}

/** "Interested" toggle (decision 4), right after the card's title. */
export function InterestedButton({ eventId, title, initial, loggedIn }: EventButtonProps) {
  const [mark, setMark] = useEventMark(eventId, initial);
  const save = useSave(loggedIn);
  const interested = mark.interested;
  return (
    <HeartLook
      title={title}
      interested={interested}
      onToggle={() => {
        track("interested", { event: eventId, on: !interested, loggedIn });
        save(
          () => setMark({ interested: !interested }),
          () => setMark({ interested }),
          () => setInterestedAction(eventId, !interested),
        );
      }}
    />
  );
}

/**
 * Thumbs up / down right of an artist name (decision 3): one or the other, the tapped one is highlighted, tapping it
 * again clears it. They never change "seen" (feature 004, M10). At the limit of artists the thumb goes back and a
 * message says why (M13).
 */
export function ArtistThumbs({
  name,
  initial,
  loggedIn,
}: {
  name: string;
  initial: Reaction | null;
  loggedIn: boolean;
}) {
  const [reaction, setReaction] = useArtistReaction(artistMatchKey(name), initial);
  const save = useSave(loggedIn);
  const [tooMany, setTooMany] = useState(false);

  function tap(target: Reaction) {
    const next = reaction === target ? null : target; // tapping the highlighted one clears it
    track(`${target}-artist`, { artist: name, on: next !== null, loggedIn });
    const undo = () => setReaction(reaction);
    save(
      () => {
        setTooMany(false);
        setReaction(next);
      },
      undo,
      async () => {
        if ((await setArtistReactionAction(name, next)) === "tooMany") {
          undo();
          setTooMany(true);
        }
      },
    );
  }

  return (
    <ThumbsLook name={name} reaction={reaction} onTap={tap}>
      {tooMany && <TooManyArtistsMessage onClose={() => setTooMany(false)} />}
    </ThumbsLook>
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
