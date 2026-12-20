// One event in the /events list (task 011). A Server Component (no "use client"): just markup.
// Only some parts are Client Components: the <li>, which opens the preview (event-card-opener.tsx), the marks of task 028
// ("seen", "interested", thumbs: marks/mark-buttons.tsx) and the ▶ Preview button (artist-preview.tsx).
// `inPreview` (task 035): the same card at the top of the preview pop-up.
// 2026-12-16 (phone feedback): no more ⓘ / title link to the event's details (removed, docs/backlog.md); the date line
// in the brand teal with the normal ticket price ("€28") or a red "Sold out" label; the preview's copy shows the tags.
// 2026-12-16 (phone feedback 3): the description cut at 3 lines (…) in the list, whole in the preview; a tag is a link
// to the events with that tag; on a phone ▶ Preview takes the room, the event link is only as wide as its text.
// 2026-12-16 (phone feedback 6): "seen" is the image's bottom-left corner (SeenCorner), no eye button.
// 2026-12-16 (phone feedback 4): the tags on every card, small, at the right of the artist's line; the preview's card
// has a YouTube and a Spotify icon (a search for the artist) in its button line: [YouTube] [Spotify] 👁 [Event link].
// 2026-12-17 (phone feedback 8): the preview's card shows the first 2 tags on a phone, like the list.
import { useTranslations } from "next-intl";
import { dateFormat, moneyFormat, utcNoon } from "@/lib/intl-formats";
import { PreviewButton, type PreviewItem } from "@/components/artist-preview";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { EventCardItem, TagLink } from "@/components/event-card-opener";
import { tagHref } from "@/lib/events/filters-href";
import { ArtistThumbs, InterestedButton, SeenCorner } from "@/components/marks/mark-buttons";
import { ticketPrice } from "@/lib/events/ticket-price";
import { venueCode } from "@/lib/events/venue-code";
import { MusicLinks } from "@/components/music-links";
import { cardArtist } from "@/lib/marks/artists";
import type { Sort } from "@/lib/marks/sort-events";
import { NO_MARK, type UserMarks } from "@/lib/marks/types";
import { artistMatchKey } from "@/lib/your-artists/names";
import type { Event } from "@/types/events-entities";

interface Props {
  event: Event;
  language: string;
  /** Logged out, the mark buttons go to the login page (task 028, decision 7). */
  loggedIn: boolean;
  marks: UserMarks;
  /** The order of the list, kept by the links of the tags. */
  sort: Sort;
  /** Task 035: the copy of the card at the top of the preview pop-up: no ▶ button, not grayed out when seen, a plain
   *  <div> (not the list's <li>), every tag (the list: the first 2), on a phone the YouTube and Spotify logos. */
  inPreview?: boolean;
}

/** The artist an event's ▶ Preview plays: the headliner / first participant (a concert without participants: its
 *  title, cardArtist), else the event title (decision 3). */
function previewArtist(event: Event): string {
  return cardArtist(event)?.name ?? event.title;
}

/** Task 035: an event of the page as the preview pop-up shows it, with its card (every category has a preview). */
export function eventPreviewItem({ event, language, loggedIn, marks, sort }: Props): PreviewItem {
  return {
    eventId: event.id,
    artist: previewArtist(event),
    mark: marks.events[event.id] ?? NO_MARK,
    card: <EventCard event={event} language={language} loggedIn={loggedIn} marks={marks} sort={sort} inPreview />,
  };
}

/** The card's layout. From 640px: a row (image | text | buttons column). Feature 002 (M1, M2): below 640px a grid,
 *  the image in a 96px column and the text next to it in the 1st row, the button line over both columns in the
 *  2nd row (no JavaScript: the same markup, other CSS, so no flash on load). minmax(0, 1fr): long words can't
 *  widen the column. */
const layout =
  "flex items-start gap-4 overflow-hidden max-sm:grid max-sm:grid-cols-[auto_minmax(0,1fr)] max-sm:gap-3";
/** The preview's card (2026-12-16): the phone's layout on every screen, the button line (YouTube, Spotify, Event
 *  link) under the image and the text; the image keeps its computer width there (w-40). */
const previewLayout = "grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3 overflow-hidden max-sm:gap-x-3";

export function EventCard({ event, language, loggedIn, marks, sort, inPreview = false }: Props) {
  const t = useTranslations();
  const first = event.sessions[0];
  // first.date is "YYYY-MM-DD", shown at noon UTC; the formatter is built once and reused (lib/intl-formats.ts)
  const date = dateFormat(language, "short").format(utcNoon(first.date));
  const more = event.sessions.length > 1 ? ` (${t("card.moreDates", { count: event.sessions.length - 1 })})` : "";
  const image = event.thumbnail ?? event.image;
  const mark = marks.events[event.id] ?? NO_MARK;
  const artist = cardArtist(event); // the headliner, or the first participant (decision 3)
  // every date sold out: a red "Sold out" label in the date line (2026-12-16; was a small dot on the link, too discreet)
  const soldOut = event.sessions.every((s) => s.status === "sold_out");
  // the normal ticket ("€28"), not the student / VIP prices (lib/events/ticket-price.ts); not shown when sold out
  const price = soldOut ? undefined : ticketPrice(event);
  // the venue's tags: the first 2 on the list's card, every one in the preview's
  const tags = (event.tags ?? []).slice(0, inPreview ? undefined : 2);
  const previewOf = previewArtist(event);

  const content = (
    <>
      {/* the thumbnail, against the card's top, bottom and left borders: -my-4 -ml-4 cancel the card's padding,
          self-stretch makes it as tall as the card (the card's overflow-hidden rounds its left corners). The image is
          absolute (inset-0): it fills that box but doesn't set its height, otherwise a portrait image (its natural
          ratio at 160 px wide) would make the card taller than its text. A tap on it opens the preview like the rest
          of the card. Feature 002 (M2): 96px wide on a phone (w-24), where the button line is under it:
          mb-0, it stops at the end of its row instead of the card's bottom. Its bottom-left corner is the "seen"
          toggle (2026-12-16, SeenCorner: a teal triangle with an eye when seen, sparkles when new); the image no
          longer fades when seen */}
      <div className={cn("relative -my-4 -ml-4 w-40 shrink-0 self-stretch max-sm:mb-0 max-sm:w-24", inPreview && "mb-0")}>
        {image ? (
          // next/image would need every venue's image domain in next.config.ts (task 011, decision 6)
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 bg-zinc-100 dark:bg-zinc-900" />
        )}
        <SeenCorner eventId={event.id} title={event.title} initial={mark} loggedIn={loggedIn} />
      </div>
      <div className="min-w-0 flex-1">
        {/* the title, with the "interested" heart (task 028) right after it, in the same line of text: a long title
            wraps and the heart follows its last line. 24px tall like the title's line, align-top: it lines up */}
        <div>
          <h2 className="inline font-semibold">{event.title}</h2>
          <span className="ml-3 inline-flex h-6 items-center align-top">
            <InterestedButton eventId={event.id} title={event.title} initial={mark} loggedIn={loggedIn} small />
          </span>
        </div>
        {/* the date line in the brand teal (2026-12-16: the grey was hard to read in dark mode; text-brand-text is
            a lighter teal there, globals.css), then the price or the red "Sold out" label */}
        <p className="text-sm font-medium text-brand-text">
          {date}
          {first.time && ` ${first.time}`}
          {more} · {t(`categories.${event.category}`)}
          {price !== undefined && ` · ${moneyFormat(language).format(price)}`}
          {/* " · " then the label, no margin: when it wraps to the next line it starts at the line's left edge */}
          {soldOut && (
            <>
              {" · "}
              <span className="inline-block rounded bg-red-600 px-1.5 align-[1px] text-xs leading-5 font-semibold whitespace-nowrap text-white uppercase">
                {t("card.soldOut")}
              </span>
            </>
          )}
        </p>
        {/* the venue's short description: 3 lines at most in the list ("…"), whole in the preview */}
        {event.subtitle && <p className={cn("text-sm", !inPreview && "line-clamp-3")}>{event.subtitle}</p>}
        <p className="text-sm text-zinc-600 dark:text-zinc-300">
          {event.location.venue}, {event.location.city}
        </p>
        {/* the artist's line: the headliner and its thumbs on the left, the venue's tags (Pop, Rock…) on the right;
            a tag is a link to the events with that tag (in the pop-up, the pop-up closes). The list shows the first
            2 tags (a phone's card is narrow), the preview every tag on a computer, the first 2 on a phone (2026-12-17:
            4 tags covered the artist and its thumbs) */}
        {(artist || tags.length > 0) && (
          <div className="mt-1 flex items-center gap-x-2 gap-y-1 text-sm">
            {artist && (
              <p className="flex min-w-0 items-center gap-1">
                <span className="truncate">{artist.name}</span>
                <ArtistThumbs
                  name={artist.name}
                  initial={marks.artists[artistMatchKey(artist.name)] ?? null}
                  loggedIn={loggedIn}
                />
              </p>
            )}
            {tags.length > 0 && (
              <ul aria-label={t("card.tags")} className="ml-auto flex shrink-0 flex-wrap justify-end gap-1">
                {tags.map((tag, i) => (
                  <li key={tag} className={cn(i >= 2 && "max-sm:hidden")}>
                    <TagLink tag={tag} href={tagHref(tag, sort)} label={t("card.tagLabel", { tag })} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      {/* the buttons on the far right (the text column above is flex-1), stacked, same width (w-24) so they line up;
          data-card-actions: a tap in this column, between or next to the buttons, doesn't open the preview.
          Feature 002 (M1): on a phone, one line under the image and the text, as wide as the card, read left to
          right [Link] [▶ Preview] (the preview's card: YouTube, Spotify, [Link]): the reverse of the column's order,
          so flex-row-reverse. ▶ Preview, the main action, takes the rest of the line (max-sm:flex-1), Link is as
          wide as its text */}
      <div
        data-card-actions
        className={cn(
          "flex shrink-0 cursor-default flex-col items-end gap-2 max-sm:col-span-2 max-sm:flex-row-reverse max-sm:items-center",
          inPreview && "col-span-2 flex-row-reverse items-center",
        )}
      >
        {/* task 035: every event: the preview of the card's artist (no participants: the event title), on our site */}
        {!inPreview && (
          <PreviewButton
            eventId={event.id}
            artist={previewOf}
            venue={venueCode(event.id)}
            className="max-sm:w-auto max-sm:min-w-0 max-sm:flex-1"
          />
        )}
        {/* the original event page, on the organiser's site. In the preview, on a phone, it takes the rest of the line */}
        <a
          href={event.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={
            t("card.eventLinkLabel", { title: event.title }) + (soldOut ? ` · ${t("card.soldOut")}` : "")
          }
          title={soldOut ? t("card.soldOut") : undefined}
          data-track="event-link"
          data-track-event={event.id}
          data-track-venue={venueCode(event.id)}
          data-track-place={inPreview ? "preview" : "card"}
          data-track-sold-out={soldOut || undefined}
          // task 036: shadcn's outline Button look (buttonVariants: its classes, on an <a>), round like ▶ Preview
          className={cn(
            buttonVariants({ variant: "outline" }),
            "h-9 w-24 rounded-full max-sm:w-auto max-sm:px-5",
            inPreview && "w-auto flex-1",
          )}
        >
          {t("card.eventLink")}
        </a>
        {/* the preview's card: the YouTube and Spotify logos left of the event link, on every screen. ("Seen" is the image's corner since 2026-12-16, no eye here) */}
        {inPreview && <MusicLinks artist={previewOf} place="card" className="mr-2" />}
      </div>
    </>
  );

  if (inPreview) {
    return (
      <div className={cn(previewLayout, "rounded-lg border border-zinc-200 p-4 dark:border-zinc-800")}>{content}</div>
    );
  }
  return (
    <EventCardItem
      eventId={event.id}
      // content-visibility: auto (code review, task 032): the browser skips layout and paint of the cards that are
      // off screen (up to 888 with "all"); contain-intrinsic-size = the height it assumes until a card is drawn
      // (~146px: the buttons column + padding + border; on a phone ~198px: the text + the button line), "auto" = it
      // remembers the real height once drawn
      className={cn(
        layout,
        "rounded-lg border border-zinc-200 p-4 [contain-intrinsic-size:auto_146px] [content-visibility:auto] max-sm:[contain-intrinsic-size:auto_198px] dark:border-zinc-800",
      )}
    >
      {content}
    </EventCardItem>
  );
}
