// One event as a cell: image, title, date and price, venue, artist, tags, buttons. Shared by the site (EventCard,
// event-card.tsx) and the chat's page (feature 005), so a change to the cell is made once.
// It only draws. What a tap does comes from the caller: the mark buttons, the thumbs, ▶ Preview and the tags are passed
// in, made from the looks of this folder. Nothing of Next.js, Server Actions or analytics in this folder
// (bundle.test.ts), because the chat's page runs outside Next.js. No "use client" either: the site renders the cell on
// its server, the interactive parts it passes in are Client Components.
// The texts: useTranslations, from translations/*.json (the chat's page puts a NextIntlClientProvider around it).
// 2026-12-16 (phone feedback): no more ⓘ / title link to the event's details (removed, docs/backlog.md); the date line
// in the brand teal with the normal ticket price ("€28") or a red "Sold out" label; the preview's cell shows the tags.
// 2026-12-16 (phone feedback 3): the description cut at 3 lines (…) in the list, whole in the preview; on a phone
// ▶ Preview takes the room, the event link is only as wide as its text.
// 2026-12-16 (phone feedback 4): the tags on every cell, small, at the right of the artist's line; the preview's cell
// has a YouTube and a Spotify icon (a search for the artist) in its button line: [YouTube] [Spotify] [Event link].
// 2026-12-17 (phone feedback 8): the preview's cell shows the first 2 tags on a phone, like the list.
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { SpotifyIcon, YoutubeIcon } from "@/components/brand-icons";
import { buttonVariants } from "@/components/ui/button";
import { previewArtist, type CellEvent } from "@/lib/events/cell-event";
import { dateFormat, moneyFormat, utcNoon } from "@/lib/intl-formats";
import { spotifySearchUrl, youtubeSearchUrl } from "@/lib/previews/artist-audio";
import { cn } from "@/lib/utils";
import type { DataAttributes } from "./data-attributes";
import { TagLook } from "./tag-look";

/** The list's layout. From 640px: a row (image | text | buttons column). Feature 002 (M1, M2): below 640px a grid,
 *  the image in a 96px column and the text next to it in the 1st row, the button line over both columns in the
 *  2nd row (no JavaScript: the same markup, other CSS, so no flash on load). minmax(0, 1fr): long words can't
 *  widen the column. */
const layout =
  "flex items-start gap-4 overflow-hidden max-sm:grid max-sm:grid-cols-[auto_minmax(0,1fr)] max-sm:gap-3";
/** The preview's cell (2026-12-16): the phone's layout on every screen, the button line (YouTube, Spotify, Event
 *  link) under the image and the text; the image keeps its computer width there (w-40). */
const previewLayout = "grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3 overflow-hidden max-sm:gap-x-3";

/** The box of a cell in a list, around an <EventCell>: a tap anywhere is `onTap`, except on its own links and buttons,
 *  which keep their action, and in the button line (`data-card-actions`), where a tap that just misses a button would
 *  otherwise count. Keyboard and screen-reader users have the ▶ Preview button (a <li> isn't focusable). */
export function EventCellItem({ onTap, children }: { onTap: () => void; children: ReactNode }) {
  return (
    <li
      // content-visibility: auto (code review, task 032): the browser skips layout and paint of the cells that are
      // off screen (up to 888 with "all"); contain-intrinsic-size = the height it assumes until a cell is drawn
      // (~146px: the buttons column + padding + border; on a phone ~198px: the text + the button line), "auto" = it
      // remembers the real height once drawn
      className={cn(
        "cursor-pointer",
        layout,
        "rounded-lg border border-zinc-200 p-4 [contain-intrinsic-size:auto_146px] [content-visibility:auto] max-sm:[contain-intrinsic-size:auto_198px] dark:border-zinc-800",
      )}
      onClick={(e) => {
        if ((e.target as Element).closest("a, button, [data-card-actions]")) return;
        // the user dragged to select text (e.g. to copy the venue): not a tap
        if (window.getSelection()?.toString()) return;
        onTap();
      }}
    >
      {children}
    </li>
  );
}

/** The box of the cell at the top of the preview, around an <EventCell inPreview>. */
export function EventCellPreviewBox({ children }: { children: ReactNode }) {
  return (
    <div className={cn(previewLayout, "rounded-lg border border-zinc-200 p-4 dark:border-zinc-800")}>{children}</div>
  );
}

export interface EventCellProps {
  event: CellEvent;
  language: string;
  /** Task 035: the cell at the top of the preview: no ▶ button, every tag (the list: the first 2; on a phone 2 as
   *  well), the whole description, the YouTube and Spotify logos. */
  inPreview?: boolean;
  /** SeenCornerLook, HeartLook and ThumbsLook with their action; left out: not shown (no account in the chat) */
  seenCorner?: ReactNode;
  heart?: ReactNode;
  /** called with the artist's name, not called for an event without an artist */
  thumbs?: (artist: string) => ReactNode;
  /** PreviewButtonLook with its action; not shown in the preview */
  previewButton?: ReactNode;
  /** how a tag is drawn; default: plain text (TagLook) */
  tag?: (tag: string) => ReactNode;
  linkData?: { event?: DataAttributes; youtube?: DataAttributes; spotify?: DataAttributes };
}

export function EventCell({
  event,
  language,
  inPreview = false,
  seenCorner,
  heart,
  thumbs,
  previewButton,
  tag: drawTag = (tag) => <TagLook tag={tag} />,
  linkData,
}: EventCellProps) {
  const t = useTranslations("card");
  const { title, artist, soldOut } = event;
  const tags = inPreview ? event.tags : event.tags.slice(0, 2);

  return (
    <>
      {/* the thumbnail, against the cell's top, bottom and left borders: -my-4 -ml-4 cancel the cell's padding,
          self-stretch makes it as tall as the cell (the cell's overflow-hidden rounds its left corners). The image is
          absolute (inset-0): it fills that box but doesn't set its height, otherwise a portrait image (its natural
          ratio at 160 px wide) would make the cell taller than its text. A tap on it opens the preview like the rest
          of the cell. Feature 002 (M2): 96px wide on a phone (w-24), where the button line is under it:
          mb-0, it stops at the end of its row instead of the cell's bottom. Its bottom-left corner is the "seen"
          toggle (2026-12-16, SeenCornerLook); the image no longer fades when seen */}
      <div className={cn("relative -my-4 -ml-4 w-40 shrink-0 self-stretch max-sm:mb-0 max-sm:w-24", inPreview && "mb-0")}>
        {event.image ? (
          // next/image would need every venue's image domain in next.config.ts (task 011, decision 6)
          // eslint-disable-next-line @next/next/no-img-element
          <img src={event.image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 bg-zinc-100 dark:bg-zinc-900" />
        )}
        {seenCorner}
      </div>
      <div className="min-w-0 flex-1">
        {/* the title, with the "interested" heart (task 028) right after it, in the same line of text: a long title
            wraps and the heart follows its last line. 24px tall like the title's line, align-top: it lines up */}
        <div>
          <h2 className="inline font-semibold">{title}</h2>
          {heart && <span className="ml-3 inline-flex h-6 items-center align-top">{heart}</span>}
        </div>
        <DateLine event={event} language={language} />
        {/* the venue's short description: 3 lines at most in the list ("…"), whole in the preview */}
        {event.subtitle && <p className={cn("text-sm", !inPreview && "line-clamp-3")}>{event.subtitle}</p>}
        <p className="text-sm text-zinc-600 dark:text-zinc-300">
          {event.venue}, {event.city}
        </p>
        {/* the artist's line: the headliner and its thumbs on the left, the venue's tags (Pop, Rock…) on the right.
            The list shows the first 2 tags (a phone's cell is narrow), the preview every tag on a computer, the first
            2 on a phone (2026-12-17: 4 tags covered the artist and its thumbs) */}
        {(artist || tags.length > 0) && (
          <div className="mt-1 flex items-center gap-x-2 gap-y-1 text-sm">
            {artist && (
              <p className="flex min-w-0 items-center gap-1">
                <span className="truncate">{artist}</span>
                {thumbs?.(artist)}
              </p>
            )}
            {tags.length > 0 && (
              <ul aria-label={t("tags")} className="ml-auto flex shrink-0 flex-wrap justify-end gap-1">
                {tags.map((tag, i) => (
                  <li key={tag} className={cn(i >= 2 && "max-sm:hidden")}>
                    {drawTag(tag)}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      {/* the buttons on the far right (the text column above is flex-1), stacked, same width (w-24) so they line up;
          data-card-actions: a tap in this column, between or next to the buttons, doesn't open the preview.
          Feature 002 (M1): on a phone, one line under the image and the text, as wide as the cell, read left to
          right [Link] [▶ Preview] (the preview's cell: YouTube, Spotify, [Link]): the reverse of the column's order,
          so flex-row-reverse. ▶ Preview, the main action, takes the rest of the line (max-sm:flex-1), Link is as
          wide as its text */}
      <div
        data-card-actions
        className={cn(
          "flex shrink-0 cursor-default flex-col items-end gap-2 max-sm:col-span-2 max-sm:flex-row-reverse max-sm:items-center",
          inPreview && "col-span-2 flex-row-reverse items-center",
        )}
      >
        {!inPreview && previewButton}
        {/* the original event page, on the organiser's site. In the preview, on a phone, it takes the rest of the line */}
        <a
          href={event.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t("eventLinkLabel", { title }) + (soldOut ? ` · ${t("soldOut")}` : "")}
          title={soldOut ? t("soldOut") : undefined}
          {...linkData?.event}
          // task 036: shadcn's outline Button look (buttonVariants: its classes, on an <a>), round like ▶ Preview
          className={cn(
            buttonVariants({ variant: "outline" }),
            "h-9 w-24 rounded-full max-sm:w-auto max-sm:px-5",
            inPreview && "w-auto flex-1",
          )}
        >
          {t("eventLink")}
        </a>
        {inPreview && <MusicLinks artist={previewArtist(event)} linkData={linkData} />}
      </div>
    </>
  );
}

/** "Fri, 15 Jan 19:00 (+2 dates) · Concert · €28", in the brand teal (2026-12-16: the grey was hard to read in dark
 *  mode; text-brand-text is a lighter teal there, globals.css). Every date sold out: a red label instead of the price
 *  (2026-12-16; was a small dot on the link, too discreet). */
function DateLine({ event, language }: { event: CellEvent; language: string }) {
  const t = useTranslations();
  // event.date is "YYYY-MM-DD", shown at noon UTC; the formatter is built once and reused (lib/intl-formats.ts)
  const date = dateFormat(language, "short").format(utcNoon(event.date));
  const more = event.moreDates > 0 ? ` (${t("card.moreDates", { count: event.moreDates })})` : "";
  return (
    <p className="text-sm font-medium text-brand-text">
      {date}
      {event.time && ` ${event.time}`}
      {more} · {t(`categories.${event.category}`)}
      {event.price !== undefined && ` · ${moneyFormat(language).format(event.price)}`}
      {/* " · " then the label, no margin: when it wraps to the next line it starts at the line's left edge */}
      {event.soldOut && (
        <>
          {" · "}
          <span className="inline-block rounded bg-red-600 px-1.5 align-[1px] text-xs leading-5 font-semibold whitespace-nowrap text-white uppercase">
            {t("card.soldOut")}
          </span>
        </>
      )}
    </p>
  );
}

const musicLink = "inline-flex h-9 shrink-0 items-center justify-center rounded-full hover:opacity-80";

/** The YouTube and Spotify logos of the preview (2026-12-16), left of the event link on every screen: each one a search
 *  for the artist the preview plays, in a new tab (Spotify's opens its app when it is installed). 36px tall, like the
 *  event link. */
function MusicLinks({ artist, linkData }: { artist: string; linkData: EventCellProps["linkData"] }) {
  const t = useTranslations("card");
  return (
    <span className="flex items-center gap-4 mr-2">
      <a
        href={youtubeSearchUrl(artist)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t("youtubeLabel", { artist })}
        title={t("youtubeLabel", { artist })}
        {...linkData?.youtube}
        className={musicLink}
      >
        <YoutubeIcon className="h-9 w-auto" />
      </a>
      <a
        href={spotifySearchUrl(artist)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t("spotifyLabel", { artist })}
        title={t("spotifyLabel", { artist })}
        {...linkData?.spotify}
        className={musicLink}
      >
        <SpotifyIcon className="size-9" />
      </a>
    </span>
  );
}
