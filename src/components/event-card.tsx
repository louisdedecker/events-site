// One event in the /events list (task 011). A Server Component (no "use client"): just markup.
// Only some parts are Client Components: the <li>, which opens the preview (event-card-opener.tsx), the marks of task 028
// ("seen", "interested", thumbs: marks/mark-buttons.tsx) and the ▶ Preview button (artist-preview.tsx).
// `inPreview` (task 035): the same card at the top of the preview pop-up.
// 2026-12-16 (phone feedback): no more ⓘ / title link to the event's details (removed, docs/backlog.md); the date line
// in the brand teal with the normal ticket price ("€28") or a red "Sold out" label; the preview's copy shows the tags.
// 2026-12-16 (phone feedback 3): the description cut at 3 lines (…) in the list, whole in the preview; a tag is a link
// to the events with that tag; on a phone ▶ Preview takes the room, the event link is only as wide as its text.
// 2026-12-16 (phone feedback 4): the tags on every card, small, at the right of the artist's line; the preview's card
// has a YouTube and a Spotify icon (a search for the artist) in its button line: [YouTube] [Spotify] 👁 [Event link].
import { useTranslations } from "next-intl";
import { dateFormat, moneyFormat, utcNoon } from "@/lib/intl-formats";
import { PreviewButton, type PreviewItem } from "@/components/artist-preview";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { EventCardItem, TagLink } from "@/components/event-card-opener";
import { tagHref } from "@/lib/events/filters-href";
import { ArtistThumbs, InterestedButton, SeenButton } from "@/components/marks/mark-buttons";
import { ticketPrice } from "@/lib/events/ticket-price";
import { venueCode } from "@/lib/events/venue-code";
import { spotifySearchUrl, youtubeSearchUrl } from "@/lib/previews/artist-audio";
import { SpotifyIcon, YoutubeIcon } from "@/components/brand-icons";
import { artistKey, cardArtist } from "@/lib/marks/artists";
import { NO_MARK, type UserMarks } from "@/lib/marks/types";
import type { Event } from "@/types/events-entities";

interface Props {
  event: Event;
  language: string;
  /** Logged out, the mark buttons go to the login page (task 028, decision 7). */
  loggedIn: boolean;
  marks: UserMarks;
  /** Task 035: the copy of the card at the top of the preview pop-up: no ▶ button, not grayed out when seen, a plain
   *  <div> (not the list's <li>), every tag (the list: the first 2), YouTube and Spotify icons (2026-12-16). */
  inPreview?: boolean;
}

/** The artist an event's ▶ Preview plays: the headliner / first participant (a concert without participants: its
 *  title, cardArtist), else the event title (decision 3). */
function previewArtist(event: Event): string {
  return cardArtist(event)?.name ?? event.title;
}

/** Task 035: an event of the page as the preview pop-up shows it, with its card (every category has a preview). */
export function eventPreviewItem({ event, language, loggedIn, marks }: Props): PreviewItem {
  return {
    eventId: event.id,
    artist: previewArtist(event),
    mark: marks.events[event.id] ?? NO_MARK,
    card: <EventCard event={event} language={language} loggedIn={loggedIn} marks={marks} inPreview />,
  };
}

/** The card's layout. From 640px: a row (image | text | buttons column). Feature 002 (M1, M2): below 640px a grid,
 *  the image in a 96px column and the text next to it in the 1st row, the button line over both columns in the
 *  2nd row (no JavaScript: the same markup, other CSS, so no flash on load). minmax(0, 1fr): long words can't
 *  widen the column. */
const layout =
  "flex items-start gap-4 overflow-hidden max-sm:grid max-sm:grid-cols-[auto_minmax(0,1fr)] max-sm:gap-3";

export function EventCard({ event, language, loggedIn, marks, inPreview = false }: Props) {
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
          mb-0, it stops at the end of its row instead of the card's bottom. A seen card (decision 2, task 028) fades
          only this image (2026-12-15: the text stays readable): `group-has-[[data-seen=true]]` = "the card (.group)
          contains an element with data-seen="true"" (CSS :has); the preview's copy has no .group, it never fades */}
      <div className="relative -my-4 -ml-4 w-40 shrink-0 self-stretch transition-opacity group-has-[[data-seen=true]]:opacity-40 max-sm:mb-0 max-sm:w-24">
        {image ? (
          // next/image would need every venue's image domain in next.config.ts (task 011, decision 6)
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 bg-zinc-100 dark:bg-zinc-900" />
        )}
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
            2 tags (a phone's card is narrow), the preview every tag (they wrap) */}
        {(artist || tags.length > 0) && (
          <div className="mt-1 flex items-center gap-x-2 gap-y-1 text-sm">
            {artist && (
              <p className="flex min-w-0 items-center gap-1">
                <span className="truncate">{artist.name}</span>
                <ArtistThumbs
                  name={artist.name}
                  initial={marks.artists[artistKey(artist.name)] ?? null}
                  loggedIn={loggedIn}
                  event={{ id: event.id, initial: mark }}
                />
              </p>
            )}
            {tags.length > 0 && (
              <ul aria-label={t("card.tags")} className="ml-auto flex shrink-0 flex-wrap justify-end gap-1">
                {tags.map((tag) => (
                  <li key={tag}>
                    <TagLink tag={tag} href={tagHref(tag)} label={t("card.tagLabel", { tag })} />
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
          right 👁 [Link] [▶ Preview]: the reverse of the column's order (▶ Preview first), so flex-row-reverse.
          2026-12-16: ▶ Preview, the main action, takes the rest of the line (max-sm:flex-1), Link is as wide as its
          text */}
      <div
        data-card-actions
        className="flex shrink-0 cursor-default flex-col items-end gap-2 max-sm:col-span-2 max-sm:flex-row-reverse max-sm:items-center"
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
            inPreview && "max-sm:flex-1",
          )}
        >
          {t("card.eventLink")}
        </a>
        {/* under the event link, centred: the "seen" eye (grays the card out, task 028). On a phone mx-2: its 44px tap
            area (mark-buttons.tsx) stays inside the card. The preview's card: the YouTube and Spotify icons (a search
            for the artist the preview plays) then the eye, in one row; on a phone left of the event link */}
        {inPreview ? (
          <span className="flex w-24 items-center justify-between max-sm:w-auto max-sm:gap-1">
            <a
              href={youtubeSearchUrl(previewOf)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("card.youtubeLabel", { artist: previewOf })}
              title={t("card.youtubeLabel", { artist: previewOf })}
              data-track="youtube-link"
              data-track-source="card"
              className="inline-flex size-8 items-center justify-center rounded-full hover:bg-accent"
            >
              <YoutubeIcon className="h-4 w-auto" />
            </a>
            <a
              href={spotifySearchUrl(previewOf)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("card.spotifyLabel", { artist: previewOf })}
              title={t("card.spotifyLabel", { artist: previewOf })}
              data-track="spotify-link"
              className="inline-flex size-8 items-center justify-center rounded-full hover:bg-accent"
            >
              <SpotifyIcon className="size-5" />
            </a>
            <span className="flex size-8 items-center justify-center">
              <SeenButton eventId={event.id} title={event.title} initial={mark} loggedIn={loggedIn} small />
            </span>
          </span>
        ) : (
          <span className="flex w-24 items-center justify-center max-sm:mx-2 max-sm:w-auto">
            <SeenButton eventId={event.id} title={event.title} initial={mark} loggedIn={loggedIn} small />
          </span>
        )}
      </div>
    </>
  );

  if (inPreview) {
    return (
      <div className={cn(layout, "rounded-lg border border-zinc-200 p-4 dark:border-zinc-800")}>{content}</div>
    );
  }
  return (
    // decision 2 (task 028): a seen card's image is grayed out. The "seen" button holds the state (it can change without
    // the page being rendered again); `group` lets the image ask "does my card contain data-seen=true?" (see above)
    <EventCardItem
      eventId={event.id}
      // content-visibility: auto (code review, task 032): the browser skips layout and paint of the cards that are
      // off screen (up to 888 with "all"); contain-intrinsic-size = the height it assumes until a card is drawn
      // (~146px: the buttons column + padding + border; on a phone ~198px: the text + the button line), "auto" = it
      // remembers the real height once drawn
      className={cn(
        layout,
        "group rounded-lg border border-zinc-200 p-4 [contain-intrinsic-size:auto_146px] [content-visibility:auto] max-sm:[contain-intrinsic-size:auto_198px] dark:border-zinc-800",
      )}
    >
      {content}
    </EventCardItem>
  );
}
