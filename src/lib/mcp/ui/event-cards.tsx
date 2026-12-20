// The event cards in the chat, drawn from the state of cards-store.ts with the site's own event cell
// (components/event-cell/). The links are plain <a>: event-cards.page.tsx opens them through the AI app.
// No analytics here: nothing is tracked inside an AI app (M29).
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { EventCell, EventCellItem, EventCellPreviewBox } from "@/components/event-cell/event-cell";
import { HeartLook, SeenCornerLook, ThumbsLook } from "@/components/event-cell/mark-looks";
import { PreviewButtonLook } from "@/components/event-cell/preview-button-look";
import { Button } from "@/components/ui/button";
import { previewArtist, type CellEvent } from "@/lib/events/cell-event";
import { YOUR_ARTISTS_LIMITS } from "@/lib/your-artists/names";
import type { CardsState, CardsStore } from "./cards-store";

export function EventCards({ store, onPreview }: { store: CardsStore; onPreview: (event: CellEvent) => void }) {
  const t = useTranslations("chatCards");
  const state = useSyncExternalStore(store.subscribe, store.getState);
  const { events, shown, total, account, failed } = state;

  if (events.length === 0) return <p className="text-sm text-muted-foreground">{t("empty")}</p>;

  const cell = (event: CellEvent, inPreview = false) => (
    <EventCell
      event={event}
      language={store.language}
      inPreview={inPreview}
      previewButton={<PreviewButtonLook artist={previewArtist(event)} onClick={() => onPreview(event)} />}
      {...(account && markButtons(event, state, store))}
    />
  );

  return (
    <>
      {state.kind === "one" ? (
        <>
          <EventCellPreviewBox>{cell(events[0], true)}</EventCellPreviewBox>
          {failed && <FailedMark reason={failed.reason} connectUrl={store.connectUrl} />}
        </>
      ) : (
        <ul className="flex flex-col gap-3">
          {events.slice(0, shown).map((event) => [
            <EventCellItem key={event.id} onTap={() => onPreview(event)}>
              {cell(event)}
            </EventCellItem>,
            failed?.eventId === event.id && (
              <li key={`${event.id} message`}>
                <FailedMark reason={failed.reason} connectUrl={store.connectUrl} />
              </li>
            ),
          ])}
        </ul>
      )}
      {state.kind === "list" && (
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
      )}
      {!account && failed?.reason !== "login" && <ConnectLine url={store.connectUrl} className="mt-3" />}
    </>
  );
}

/** The seen corner, the heart and the thumbs of one card. */
function markButtons(event: CellEvent, { marks }: CardsState, store: CardsStore) {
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
