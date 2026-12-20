// One event in the chat (feature 005, M18–M20): the site's preview cell, the artist's songs, then every date with its
// tickets. Opened from a list it also has the number, ✕ and ‹ ›.
import { XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { EventCellPreviewBox } from "@/components/event-cell/event-cell";
import { Songs, type SongsState } from "@/components/event-cell/songs";
import { StepBar } from "@/components/event-cell/step-bar";
import { useSwipe } from "@/components/event-cell/use-swipe";
import { Button } from "@/components/ui/button";
import { previewArtist } from "@/lib/events/cell-event";
import { dateFormat, moneyFormat, utcNoon } from "@/lib/intl-formats";
import type { EventDate } from "../card-data";
import type { CardEvent } from "./cards-store";

export interface PreviewWalk {
  /** "Event 2 / 8" */
  place: number;
  total: number;
  hasPrev: boolean;
  hasNext: boolean;
  loading: boolean;
  failed: boolean;
  onStep: (delta: -1 | 1) => void;
  onClose: () => void;
}

interface EventPreviewProps {
  event: CardEvent;
  language: string;
  /** <EventCell inPreview> */
  cell: ReactNode;
  /** under the cell: a mark that couldn't be saved */
  message?: ReactNode;
  songs: SongsState;
  /** only when opened from a list */
  walk?: PreviewWalk;
}

export function EventPreview({ event, language, cell, message, songs, walk }: EventPreviewProps) {
  const t = useTranslations();
  const artist = previewArtist(event);
  const swipe = useSwipe((direction) => {
    if (direction === "prev" ? walk?.hasPrev : walk?.hasNext) walk?.onStep(direction === "prev" ? -1 : 1);
  });

  return (
    <section
      aria-label={t("preview.dialogLabel", { artist })}
      tabIndex={-1}
      data-preview
      className="overflow-hidden rounded-lg border bg-background outline-none"
      {...swipe}
    >
      {walk && (
        <div data-preview-top className="flex items-center justify-between gap-2 px-3 pt-3">
          <p aria-live="polite" className="text-sm font-medium text-muted-foreground tabular-nums">
            {t("preview.position", { n: walk.place, total: walk.total })}
          </p>
          <Button
            type="button"
            variant="secondary"
            size="icon"
            onClick={walk.onClose}
            aria-label={t("preview.close")}
            className="rounded-full"
          >
            <XIcon aria-hidden="true" />
          </Button>
        </div>
      )}
      {/* key: another event = a new player, the previous one stops */}
      <div key={event.id} className="flex flex-col gap-3 p-3">
        <EventCellPreviewBox>{cell}</EventCellPreviewBox>
        {message}
        {/* as tall as Deezer's player: ten iTunes clips would push the dates far down */}
        <div className="flex max-h-[300px] flex-col overflow-y-auto text-sm">
          <Songs artist={artist} state={songs} />
        </div>
        <DatesAndTickets dates={event.dates} language={language} />
      </div>
      {walk?.failed && (
        <p role="alert" className="px-3 pb-3 text-sm text-destructive">
          {t("chatCards.error")}
        </p>
      )}
      {walk && (walk.hasPrev || walk.hasNext) && (
        <StepBar
          hasPrev={walk.hasPrev}
          hasNext={walk.hasNext}
          disabled={walk.loading}
          onStep={walk.onStep}
          progress={walk.place / walk.total}
          className="flex"
        />
      )}
    </section>
  );
}

/** Every date still to come. The statuses with nothing to buy come without prices and link (card-data.ts). */
export function DatesAndTickets({ dates, language }: { dates: EventDate[]; language: string }) {
  const t = useTranslations("chatCards");
  const day = (date: string) => dateFormat(language, "short").format(utcNoon(date));
  return (
    <div>
      <h3 className="font-semibold">{t("dates")}</h3>
      <ul className="text-sm">
        {dates.map(({ date, time, end, status, prices = [], ticketUrl }, i) => {
          const when = `${day(date)}${time ? ` ${time}` : ""}${end ? ` – ${day(end)}` : ""}`;
          return (
            <li key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t py-2 first:mt-1">
              <span className="font-medium">{when}</span>
              {status !== "unknown" && <span>{t(`status.${status}`)}</span>}
              {prices.length > 0 && (
                <span className="text-muted-foreground">
                  {prices.map((p) => `${p.label} ${moneyFormat(language).format(p.amount)}`.trim()).join(" · ")}
                </span>
              )}
              {ticketUrl && (
                <a
                  href={ticketUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t("ticketsLabel", { date: when })}
                  className="ml-auto underline underline-offset-4"
                >
                  {t("tickets")}
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
