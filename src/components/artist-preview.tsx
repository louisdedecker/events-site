"use client";
// The artist preview (task 035): the card's ▶ Preview button and the pop-up
// it opens. A Client Component: state, a ref and a fetch on tap. The cards around it stay Server Components.
//
// ONE pop-up for the whole list (<PreviewProvider> around it, events/page.tsx), not one per card: the big ‹ › arrows
// (outside the pop-up, left and right) walk through the events of the page. The provider gets those concerts in page order (`items`), each with its card
// already rendered by the server (<EventCard inPreview>), and the ▶ button of a card opens the pop-up at its event.
//
// The pop-up, top to bottom: ×, the event's card (same component as in the list: marks included),
// then what our route GET /api/artist-audio found for the artist:
// - deezer: Deezer's widget, loaded and playing its first song as soon as the event is shown (it sets Deezer's cookies, no consent step)
// - itunes: up to 10 songs with a 30 s clip each, the first plays by itself, one at a time, + Apple's credits and links
// - youtube: nothing to play here, a link to a YouTube search
// Nothing is fetched for the events nobody opens; each artist's answer is kept, so going back to an event doesn't ask
// the server again. Showing an event marks it as seen (logged in only, useMarkSeen).
// Past the first / last event of the page, the arrows load the previous / next page of the list behind the pop-up
// and go on with its last / first event.
// Opened by the ▶ button, or a tap anywhere on an event's card (event-card-opener.tsx).
// While open, the pop-up adds one step to the browser history (useCloseOnBack, feature 002): the phone's Back gesture
// or the browser's Back button closes it and the list stays as it was.
// On a phone (`phone:`, globals.css: a small touch screen, feature 002) the pop-up fills the whole screen and the ‹ ›
// arrows move from outside the box into a bar at its bottom, with the hint "swipe for more events" between them.
// A narrow window on a computer keeps the box, with the bar (no room for the arrows outside) but no hint and no swipe.
// On a phone, a left / right swipe in the pop-up does what › / ‹ do (task 5); a mostly vertical move is a scroll.
// 2026-12-16 (phone feedback): "Event 3 / 78" at the top left (the place in the whole filtered list, not the page),
// a bigger hint, and the bottom bar fills with a light teal from the left as you go through the list (progress).
import { ChevronLeftIcon, ChevronRightIcon, PlayIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { createContext, use, useEffect, useEffectEvent, useRef, useState, useTransition, type ReactNode } from "react";
import { useMarkSeen } from "@/components/marks/mark-buttons";
import { useCloseOnBack } from "@/components/use-close-on-back";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { YoutubeIcon } from "@/components/brand-icons";
import { useRouter } from "@/i18n/navigation";
import { track } from "@/lib/analytics";
import { PHONE_QUERY } from "@/lib/phone";
import type { EventMark } from "@/lib/marks/types";
import { youtubeSearchUrl, type ArtistAudio } from "@/lib/previews/artist-audio";
import { swipeDirection } from "@/lib/previews/swipe";

type State = { status: "loading" } | { status: "error" } | { status: "ready"; audio: ArtistAudio };

/** One event of the page, as the pop-up shows it (built by eventPreviewItem, event-card.tsx). */
export interface PreviewItem {
  eventId: string;
  /** the artist to preview: the card's headliner / first participant, else the event title */
  artist: string;
  /** the event's mark as the server sent it (the pop-up marks it as seen) */
  mark: EventMark;
  /** <EventCard inPreview>, rendered by the server */
  card: ReactNode;
}

/** What the ▶ button and a tap on a card need: open the pop-up at an event. `leave`: a tag in the pop-up's card
 *  (2026-12-16) goes to another list, then the pop-up closes. */
interface PreviewControls {
  open: (eventId: string) => void;
  leave: (href: string) => void;
}
const PreviewContext = createContext<PreviewControls | null>(null);

/** Open / close the preview of the list; null outside a <PreviewProvider>. */
export function usePreview(): PreviewControls | null {
  return use(PreviewContext);
}

export function PreviewProvider({
  items,
  loggedIn,
  prevHref,
  nextHref,
  offset,
  total,
  children,
}: {
  items: PreviewItem[];
  loggedIn: boolean;
  /** how many events of the filtered list come before this page (0 on page 1), and how many there are in all: the
   *  pop-up shows "Event offset + n / total" */
  offset: number;
  total: number;
  /** the list's previous / next page (null: none). The arrows go there after the first / last event of this page */
  prevHref: string | null;
  nextHref: string | null;
  children: ReactNode;
}) {
  const t = useTranslations("preview");
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  // the event shown, null = closed: closing unmounts the content, the Deezer iframe and the iTunes clip stop playing.
  // The item itself, not its index: while another page loads, it stays on screen (it is not in `items` any more)
  const [shown, setShown] = useState<PreviewItem | null>(null);
  // an arrow went past the end of the page: the other page is loading, then show its first / last event
  const [goingTo, setGoingTo] = useState<"first" | "last" | null>(null);
  const [loadingPage, startPageLoad] = useTransition();
  // the route's answer per artist; no entry yet = loading
  const [answers, setAnswers] = useState<Record<string, State>>({});
  const inFlight = useRef(new Set<string>()); // artists being asked now: no second request for the same one
  const markSeen = useMarkSeen(loggedIn);
  // Back closes the pop-up (dialog.close() → onClose below, like ×); no analytics event for it
  useCloseOnBack(shown !== null, () => dialog.current?.close());

  async function load(artist: string) {
    if (inFlight.current.has(artist)) return;
    inFlight.current.add(artist);
    let next: State;
    try {
      const res = await fetch(`/api/artist-audio?name=${encodeURIComponent(artist)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const audio = (await res.json()) as ArtistAudio;
      track("preview-source", { source: audio.source });
      next = { status: "ready", audio };
    } catch {
      next = { status: "error" };
    }
    inFlight.current.delete(artist);
    setAnswers((a) => ({ ...a, [artist]: next }));
  }

  // Showing an event (▶, a tap on the card, an arrow, a new page): mark it as seen, ask the route unless its artist's
  // answer is known. In an effect on the event shown, because a new page's first event is only known once the
  // page has arrived (below). useEffectEvent: reads the latest answers without making them a dependency
  const onShown = useEffectEvent((item: PreviewItem) => {
    markSeen(item.eventId, item.mark);
    const known = answers[item.artist];
    if (!known || known.status === "error") void load(item.artist);
  });
  useEffect(() => {
    if (shown) onShown(shown);
  }, [shown]);

  function open(eventId: string) {
    const item = items.find((it) => it.eventId === eventId);
    if (!item) return;
    dialog.current?.showModal();
    setShown(item);
  }

  // A tag in the pop-up's card: the list of that tag. router.replace, not push: the pop-up's history step becomes the
  // new list's entry (like the Filters panel), so Back goes to the list it came from. The pop-up closes when the new
  // list has arrived (the effect on `items` below): closing first would take the step back while the URL is the old one
  const leaving = useRef(false);
  function leave(href: string) {
    setGoingTo(null);
    leaving.current = true;
    startPageLoad(() => router.replace(href));
  }

  const index = shown ? items.findIndex((it) => it.eventId === shown.eventId) : -1;
  const hasPrev = index > 0 || (index === 0 && prevHref !== null);
  const hasNext = (index >= 0 && index < items.length - 1) || (index === items.length - 1 && nextHref !== null);
  // the place of the event shown in the whole list (1-based). While another page loads, the event shown is not in
  // `items` any more (index -1): keep the last known place
  const [place, setPlace] = useState(0);
  if (index >= 0 && offset + index + 1 !== place) setPlace(offset + index + 1);

  // ‹ › (the arrows, the ← → keys) and the swipe. Analytics only when it moves: the arrows record preview-prev /
  // preview-next, a swipe preview-swipe with its direction
  function step(delta: -1 | 1, via: "arrow" | "swipe" = "arrow") {
    if (index < 0 || loadingPage) return; // closed, or a page is loading
    const record = (data: Record<string, string>) =>
      via === "swipe"
        ? track("preview-swipe", { direction: delta < 0 ? "prev" : "next" })
        : track(delta < 0 ? "preview-prev" : "preview-next", data);
    const i = index + delta;
    if (i >= 0 && i < items.length) {
      record({ event: items[i].eventId });
      setShown(items[i]);
      return;
    }
    // past the first / last event of this page: load the previous / next page of the list (behind the pop-up)
    const href = delta < 0 ? prevHref : nextHref;
    if (!href) return; // nothing further (the arrow is hidden): a swipe does nothing
    record({ page: delta < 0 ? "previous" : "next" });
    setGoingTo(delta < 0 ? "last" : "first");
    startPageLoad(() => router.push(href));
  }

  // The other page arrived (new `items` from the server): show its first / last event. Done while rendering, the
  // React way to adjust state to new props (react.dev "You Might Not Need an Effect"), not in an effect
  const [seenItems, setSeenItems] = useState(items);
  if (items !== seenItems) {
    setSeenItems(items);
    if (goingTo && items.length > 0) {
      setGoingTo(null);
      setShown(items[goingTo === "first" ? 0 : items.length - 1]);
    }
  }
  // …a page without concerts: keep going the same way while there is a page, else close. A navigation and a DOM
  // call, so an effect (they are not React state)
  const onEmptyPage = useEffectEvent(() => {
    if (leaving.current) {
      leaving.current = false;
      dialog.current?.close();
      return;
    }
    if (!goingTo || items.length > 0) return;
    const href = goingTo === "first" ? nextHref : prevHref;
    if (href) startPageLoad(() => router.push(href));
    else dialog.current?.close();
  });
  useEffect(() => onEmptyPage(), [items]);

  // The swipe (phone only): where the finger touched the screen; touchend compares it with where it was lifted.
  // A ref, not state: nothing to re-render. null = no swipe going on (not a phone, two fingers, an audio player)
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  function onTouchStart(e: React.TouchEvent) {
    touchStart.current = null;
    // on a phone only (the same query as phone:), checked at touch time: the phone can be turned
    if (e.touches.length !== 1 || !window.matchMedia(PHONE_QUERY).matches) return;
    // dragging an audio player's slider is not a swipe
    if ((e.target as Element).closest("audio, input")) return;
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }
  function onTouchEnd(e: React.TouchEvent) {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const end = e.changedTouches[0];
    const direction = swipeDirection(end.clientX - start.x, end.clientY - start.y);
    if (direction) step(direction === "next" ? 1 : -1, "swipe");
  }

  const item = shown;
  // the big ‹ › buttons, outside the pop-up, close to its left / right border, vertically centred. Not on a phone or
  // in a narrow window (no room outside the pop-up): the bottom bar has its own ‹ ›
  const arrow =
    "absolute top-1/2 z-10 inline-flex h-14 w-14 -translate-y-1/2 items-center justify-center rounded-full bg-background text-foreground shadow-lg ring-1 ring-black/10 hover:bg-zinc-100 disabled:cursor-wait disabled:opacity-50 max-sm:hidden phone:hidden dark:ring-white/15 dark:hover:bg-zinc-800";

  return (
    <PreviewContext value={{ open, leave }}>
      {children}
      <dialog
        ref={dialog}
        aria-label={item ? t("dialogLabel", { artist: item.artist }) : undefined}
        onClose={() => {
          setShown(null);
          setGoingTo(null);
        }}
        // ← → walk through the events, except in an audio player (where the arrows seek)
        onKeyDown={(e) => {
          if ((e.target as Element).closest("audio, input")) return;
          if (e.key === "ArrowLeft") step(-1);
          if (e.key === "ArrowRight") step(1);
        }}
        // a click on the backdrop has the <dialog> itself as target (clicks inside hit its children) → close
        onClick={(e) => {
          if (e.target !== e.currentTarget) return;
          track("preview-close");
          e.currentTarget.close();
        }}
        // the <dialog> itself is transparent and doesn't clip (overflow-visible), so the arrows can sit outside the box;
        // the white box is the inner div. phone: on a phone the dialog fills the whole screen (no margin, the height
        // of the visible screen without the address bar: dvh); max-w/max-h-none drop the browser's own limits.
        // outline-none: showModal() runs before the content is there, so the browser focuses the <dialog> itself and
        // drew its focus ring (blue-green) around the whole pop-up; the buttons inside keep their own ring
        className="m-auto h-[80dvh] max-h-[calc(100%-2rem)] w-[min(48rem,calc(100%-2rem))] overflow-visible bg-transparent p-0 outline-none text-left text-foreground backdrop:bg-black/60 phone:m-0 phone:h-dvh phone:max-h-none phone:w-full phone:max-w-none"
      >
        {item && (
          <>
            {hasPrev && (
              <button
                type="button"
                onClick={() => step(-1)}
                disabled={loadingPage}
                aria-label={t("previous")}
                title={t("previous")}
                className={`${arrow} -left-4 -translate-x-full`}
              >
                <ChevronLeftIcon aria-hidden="true" className="size-7" strokeWidth={2.5} />
              </button>
            )}
            {hasNext && (
              <button
                type="button"
                onClick={() => step(1)}
                disabled={loadingPage}
                aria-label={t("next")}
                title={t("next")}
                className={`${arrow} -right-4 translate-x-full`}
              >
                <ChevronRightIcon aria-hidden="true" className="size-7" strokeWidth={2.5} />
              </button>
            )}
            {/* 80% of the screen height (the whole screen on a phone): × on top, the card, the player fills the rest,
                on a phone or in a narrow window the bottom bar under it */}
            <div
              onTouchStart={onTouchStart}
              onTouchEnd={onTouchEnd}
              onTouchCancel={() => (touchStart.current = null)}
              className="flex h-full flex-col overflow-hidden rounded-lg bg-background shadow-xl phone:rounded-none phone:shadow-none"
            >
              {/* "Event 3 / 78" on the left, × on the right */}
              <div className="flex shrink-0 items-center justify-between gap-2 px-4 pt-3 pb-2">
                <p className="text-sm font-medium text-muted-foreground" aria-live="polite">
                  {place > 0 && t("position", { n: place, total })}
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  onClick={() => dialog.current?.close()}
                  data-track="preview-close"
                  aria-label={t("close")}
                  className="rounded-full"
                >
                  <XIcon aria-hidden="true" />
                </Button>
              </div>
              {/* On a phone or in a narrow window the card and the player scroll together, between × and the bottom bar
                  (a fixed card would leave little room for the songs); on a computer the card stays, only the player scrolls.
                  key: another event = a new Deezer iframe / new clips (the previous one stops), scrolled to the top */}
              <div
                key={item.eventId}
                data-preview-scroll
                className="flex min-h-0 flex-1 flex-col max-sm:overflow-y-auto max-sm:overscroll-contain phone:overflow-y-auto phone:overscroll-contain"
              >
                <div className="shrink-0 px-4">{item.card}</div>
                <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 pt-3 pb-4 text-sm max-sm:flex-[1_0_auto] max-sm:overflow-visible phone:flex-[1_0_auto] phone:overflow-visible">
                  <PreviewContent artist={item.artist} state={answers[item.artist] ?? { status: "loading" }} />
                </div>
              </div>
              <PhoneBar
                hasPrev={hasPrev}
                hasNext={hasNext}
                disabled={loadingPage}
                step={step}
                progress={total > 0 ? place / total : 0}
              />
            </div>
          </>
        )}
      </dialog>
    </PreviewContext>
  );
}

/** The bottom bar of the pop-up, on a phone or in a narrow window: ‹ on the left, › on the right, and on a phone the
 *  hint "Swipe for more events" in the middle. Behind them, the bar fills with a light teal from the left, as far as
 *  the event shown in the whole list (`progress`, 0–1): the whole height of the bar, growing to the right. An arrow with nothing further is not shown, its place stays empty (the hint doesn't
 *  move). The arrows call the same step() as the big arrows on a computer: same events (preview-prev / preview-next), same
 *  page loads, disabled while a page loads. */
function PhoneBar({
  hasPrev,
  hasNext,
  disabled,
  step,
  progress,
}: {
  hasPrev: boolean;
  hasNext: boolean;
  disabled: boolean;
  step: (delta: -1 | 1) => void;
  progress: number;
}) {
  const t = useTranslations("preview");
  const arrow = "relative size-11 rounded-full disabled:cursor-wait";
  return (
    <div className="relative hidden shrink-0 items-center justify-between gap-2 border-t px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] max-sm:flex phone:flex">
      {/* the progress: behind the arrows and the hint (they are `relative`, so they paint over it) */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 bg-primary/15 transition-[width] duration-300"
        style={{ width: `${Math.min(100, progress * 100)}%` }}
      />
      {hasPrev ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => step(-1)}
          disabled={disabled}
          aria-label={t("previous")}
          className={arrow}
        >
          <ChevronLeftIcon aria-hidden="true" className="size-7" strokeWidth={2.5} />
        </Button>
      ) : (
        <span aria-hidden="true" className="size-11 shrink-0" />
      )}
      <p className="relative hidden text-center text-base font-medium phone:block">{t("swipeHint")}</p>
      {hasNext ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => step(1)}
          disabled={disabled}
          aria-label={t("next")}
          className={arrow}
        >
          <ChevronRightIcon aria-hidden="true" className="size-7" strokeWidth={2.5} />
        </Button>
      ) : (
        <span aria-hidden="true" className="size-11 shrink-0" />
      )}
    </div>
  );
}

/** The card's ▶ Preview button: opens the list's pop-up at this event. */
export function PreviewButton({
  eventId,
  artist,
  venue,
  className,
}: {
  eventId: string;
  artist: string;
  venue: string;
  /** the card's size on a phone (event-card.tsx) */
  className?: string;
}) {
  const tCard = useTranslations("card");
  const preview = use(PreviewContext);
  if (!preview) throw new Error("PreviewButton must be inside <PreviewProvider> (events/page.tsx)");
  return (
    // task 036: shadcn's Button (default variant: the brand teal, task 037), round: the card's main action. Same size
    // on a computer (96 × 36px); on a phone the card makes it take the rest of the line
    <Button
      type="button"
      onClick={() => preview.open(eventId)}
      aria-label={tCard("previewLabel", { artist })}
      aria-haspopup="dialog"
      data-track="preview"
      data-track-event={eventId}
      data-track-venue={venue}
      className={cn("h-9 w-24 rounded-full", className)}
    >
      <PlayIcon aria-hidden="true" fill="currentColor" className="size-3" /> {tCard("preview")}
    </Button>
  );
}

function PreviewContent({ artist, state }: { artist: string; state: State }) {
  const t = useTranslations("preview");
  if (state.status === "loading") return <p className="text-zinc-500 dark:text-zinc-400">{t("loading")}</p>;
  if (state.status === "error") {
    return (
      <>
        <p>{t("error")}</p>
        <YoutubeLink href={youtubeSearchUrl(artist)} source="error" label={t("youtubeSearch", { artist })} />
      </>
    );
  }

  const { audio } = state;
  return (
    <>
      {audio.source === "deezer" && (
        <iframe
          title={t("deezerTitle", { artist: audio.artist })}
          // autoplay=1: plays the first song by itself (2026-12-19; the widget ignores "true"), also after ‹ › (a new
          // iframe). The browser allows it because the visitor just tapped and `allow` passes that on to Deezer's page
          src={`${audio.widgetUrl}?autoplay=1`}
          className="min-h-[300px] w-full flex-1 rounded"
          allow="autoplay; encrypted-media; clipboard-write"
        />
      )}

      {audio.source === "itunes" && <ItunesSongs songs={audio.songs} />}

      {/* no Deezer, no iTunes: the YouTube search is all there is, as a big link. Otherwise YouTube (and Spotify) are
          the icons in the card's button line (2026-12-16, event-card.tsx), no "More on YouTube" under the player */}
      {audio.source === "youtube" && (
        <YoutubeLink href={audio.youtubeSearchUrl} source={audio.source} label={t("youtubeSearch", { artist })} />
      )}
    </>
  );
}

function ItunesSongs({ songs }: { songs: Extract<ArtistAudio, { source: "itunes" }>["songs"] }) {
  const t = useTranslations("preview");
  // the clip playing now: starting another one pauses it (one clip at a time)
  const playing = useRef<HTMLAudioElement | null>(null);
  const autoPlayed = useRef(false); // the first clip started by itself: not something the user did, not counted

  function onPlay(e: React.SyntheticEvent<HTMLAudioElement>) {
    if (playing.current && playing.current !== e.currentTarget) playing.current.pause();
    playing.current = e.currentTarget;
    if (e.currentTarget.autoplay && !autoPlayed.current) autoPlayed.current = true;
    else track("preview-clip");
  }

  return (
    <>
      <ul className="flex flex-col gap-3">
        {songs.map((s, i) => (
          <li key={s.previewUrl} className="flex items-center gap-3">
            {/* Apple's 100×100 artwork: next/image would need Apple's image domain in next.config.ts */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.artwork} alt="" width={50} height={50} loading="lazy" className="h-12 w-12 shrink-0 rounded" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{s.title}</p>
              {/* the first clip plays by itself, like Deezer's first song (2026-12-20); the others: nothing is
                  downloaded before the tap. The browser streams Apple's file directly */}
              <audio src={s.previewUrl} controls autoPlay={i === 0} preload="none" onPlay={onPlay} className="mt-1 h-8 w-full" />
              <a
                href={s.appleMusicUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-track="apple-music-link"
                className="text-xs text-zinc-500 dark:text-zinc-400 underline hover:text-foreground"
              >
                {t("appleMusic")}
              </a>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">{t("itunesCredit")}</p>
    </>
  );
}

function YoutubeLink({ href, source, label }: { href: string; source: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      data-track="youtube-link"
      data-track-source={source}
      // max-sm: on a phone a long artist name wraps inside the button instead of running off the screen
      className={cn(
        buttonVariants({ variant: "outline", size: "lg" }),
        "mt-4 self-start rounded-full px-4 max-sm:h-auto max-sm:min-h-10 max-sm:max-w-full max-sm:py-2 max-sm:whitespace-normal",
      )}
    >
      <YoutubeIcon /> {label} ↗
    </a>
  );
}

