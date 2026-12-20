// The event cards in the chat, drawn from the state of cards-store.ts with the site's own event cell
// (components/event-cell/). The links are plain <a>: event-cards.page.tsx opens them through the AI app.
// No analytics here: nothing is tracked inside an AI app (M29).
import { useTranslations } from "next-intl";
import { useEffect, useRef, useSyncExternalStore, type RefObject } from "react";
import { EventCell, EventCellItem } from "@/components/event-cell/event-cell";
import { HeartLook, SeenCornerLook, ThumbsLook } from "@/components/event-cell/mark-looks";
import { PreviewButtonLook } from "@/components/event-cell/preview-button-look";
import { Button } from "@/components/ui/button";
import { previewArtist } from "@/lib/events/cell-event";
import { YOUR_ARTISTS_LIMITS } from "@/lib/your-artists/names";
import type { CardEvent, CardsState, CardsStore } from "./cards-store";
import { EventPreview, type PreviewWalk } from "./event-preview";

export function EventCards({ store }: { store: CardsStore }) {
  const t = useTranslations("chatCards");
  const state = useSyncExternalStore(store.subscribe, store.getState);
  const { events, shown, open, total, account, failed } = state;
  const root = useRef<HTMLDivElement>(null);
  useFollowPreview(root, state);

  if (events.length === 0) return <p className="text-sm text-muted-foreground">{t("empty")}</p>;

  const cell = (event: CardEvent, inPreview = false) => (
    <EventCell
      event={event}
      language={store.language}
      inPreview={inPreview}
      previewButton={
        <PreviewButtonLook
          artist={previewArtist(event)}
          onClick={() => store.openPreview(event.id)}
          data={{ "data-opens": event.id }}
        />
      }
      {...(account && markButtons(event, state, store))}
    />
  );
  const inPreview = open === null ? undefined : events[open];

  return (
    <div ref={root}>
      {inPreview ? (
        <EventPreview
          event={inPreview}
          language={store.language}
          cell={cell(inPreview, true)}
          message={failed && <FailedMark reason={failed.reason} connectUrl={store.connectUrl} />}
          songs={state.songsBlocked ? { status: "error" } : (state.songs[previewArtist(inPreview)] ?? { status: "loading" })}
          walk={state.kind === "list" ? walk(open!, state, store) : undefined}
        />
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {events.slice(0, shown).map((event) => [
              <EventCellItem key={event.id} onTap={() => store.openPreview(event.id)}>
                {cell(event)}
              </EventCellItem>,
              failed?.eventId === event.id && (
                <li key={`${event.id} message`}>
                  <FailedMark reason={failed.reason} connectUrl={store.connectUrl} />
                </li>
              ),
            ])}
          </ul>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <p aria-live="polite" className="text-sm text-muted-foreground tabular-nums">
              {t("count", { shown, total })}
            </p>
            {state.hasMore && (
              <Button type="button" variant="outline" size="lg" disabled={state.loading} onClick={() => void store.showMore()}>
                {t("showMore")}
              </Button>
            )}
            {state.loadFailed && (
              <p role="alert" className="text-sm text-destructive">
                {t("error")}
              </p>
            )}
          </div>
        </>
      )}
      {!account && failed?.reason !== "login" && <ConnectLine url={store.connectUrl} className="mt-3" />}
    </div>
  );
}

/** What the preview needs to go through the list. */
function walk(open: number, state: CardsState, store: CardsStore): PreviewWalk {
  return {
    place: store.start + open + 1,
    total: state.total,
    hasPrev: open > 0,
    hasNext: open < state.events.length - 1 || state.hasMore,
    loading: state.loading,
    failed: state.loadFailed,
    onStep: (delta) => void store.step(delta),
    onClose: store.closePreview,
  };
}

/**
 * The preview takes the list's place, so what you look at moves: the top of the preview comes into view when it opens or
 * shows another event, the event's card when it closes (M19). The keyboard goes along. Not for the answer about one event:
 * the conversation stays where it is.
 */
function useFollowPreview(root: RefObject<HTMLDivElement | null>, { kind, open, events }: CardsState) {
  const previous = useRef(open);
  useEffect(() => {
    const before = previous.current;
    previous.current = open;
    if (kind === "one" || before === open) return;
    const find = (selector: string) => root.current?.querySelector<HTMLElement>(selector);
    const target =
      open === null ? find(`[data-opens="${CSS.escape(events[before!].id)}"]`) : find("[data-preview-top]");
    if (open === null) target?.focus({ preventScroll: true });
    else if (before === null) find("[data-preview]")?.focus({ preventScroll: true });

    // the AI app makes the page as tall as its content a moment later: only then there is something to scroll to
    const show = () => target?.scrollIntoView({ block: open === null ? "center" : "nearest" });
    show();
    window.addEventListener("resize", show);
    const stop = setTimeout(() => window.removeEventListener("resize", show), 500);
    return () => {
      clearTimeout(stop);
      window.removeEventListener("resize", show);
    };
  }, [root, kind, open, events]);
}

/** The seen corner, the heart and the thumbs of one card. */
function markButtons(event: CardEvent, { marks }: CardsState, store: CardsStore) {
  const { id, title } = event;
  const { seen = false, interested = false } = marks.events[id] ?? {};
  return {
    seenCorner: <SeenCornerLook title={title} seen={seen} onToggle={() => void store.toggle(id, "seen")} />,
    heart: <HeartLook title={title} interested={interested} onToggle={() => void store.toggle(id, "interested")} />,
    thumbs: (artist: string) => (
      <ThumbsLook name={artist} reaction={store.reactionTo(artist)} onTap={(thumb) => void store.react(id, artist, thumb)} />
    ),
  };
}

/** Under the card whose mark couldn't be saved. The page is as tall as its content, so a message at the bottom of the
 *  "screen", as on the site, could be far from the button. */
function FailedMark({ reason, connectUrl }: { reason: NonNullable<CardsState["failed"]>["reason"]; connectUrl: string }) {
  const t = useTranslations();
  return (
    <div role="alert">
      {reason === "login" ? (
        <ConnectLine url={connectUrl} />
      ) : (
        <p className="text-sm text-destructive">
          {reason === "tooManyArtists" ? t("yourArtists.tooMany", { max: YOUR_ARTISTS_LIMITS.artists }) : t("chatCards.error")}
        </p>
      )}
    </div>
  );
}

function ConnectLine({ url, className = "" }: { url: string; className?: string }) {
  const t = useTranslations("chatCards");
  return (
    <p className={`text-sm ${className}`}>
      {t.rich("connect", {
        link: (text) => (
          <a href={url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
            {text}
          </a>
        ),
      })}
    </p>
  );
}
