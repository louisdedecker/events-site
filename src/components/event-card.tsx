// One event in the /events list (task 011). A Server Component (no "use client"): just markup.
// Only some parts are Client Components: the <li> and the title, which open the details (event-card-opener.tsx) and the marks of task 028
// ("seen", "interested", thumbs: marks/mark-buttons.tsx) and the ▶ Preview button (artist-preview.tsx).
// `inPreview` (task 035): the same card at the top of the preview pop-up.
import { useTranslations } from "next-intl";
import { dateFormat, utcNoon } from "@/lib/intl-formats";
import { PreviewButton, type PreviewItem } from "@/components/artist-preview";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { EventCardItem, EventTitleButton, MoreInfoButton } from "@/components/event-card-opener";
import { ArtistThumbs, InterestedButton, SeenButton } from "@/components/marks/mark-buttons";
import { venueCode } from "@/lib/events/venue-code";
import { artistKey, cardArtist } from "@/lib/marks/artists";
import { NO_MARK, type UserMarks } from "@/lib/marks/types";
import type { Event } from "@/types/events-entities";

/** "ab:123" → "/events/ab%3A123". No language: the i18n router puts it in front ("/fr/events/…", task 019). */
export function eventDetailHref(id: string): string {
  return `/events/${encodeURIComponent(id)}`;
}

interface Props {
  event: Event;
  language: string;
  /** Logged out, the mark buttons go to the login page (task 028, decision 7). */
  loggedIn: boolean;
  marks: UserMarks;
  /** Task 035: the copy of the card at the top of the preview pop-up: no ▶ button, not grayed out when seen, the
   *  title doesn't open the details (it is a plain <div>, not the list's <li>). */
  inPreview?: boolean;
}

/** The artist an event's ▶ Preview plays: the headliner / first participant, else the event title (decision 3). */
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

export function EventCard({ event, language, loggedIn, marks, inPreview = false }: Props) {
  const t = useTranslations();
  const first = event.sessions[0];
  // first.date is "YYYY-MM-DD", shown at noon UTC; the formatter is built once and reused (lib/intl-formats.ts)
  const date = dateFormat(language, "short").format(utcNoon(first.date));
  const more = event.sessions.length > 1 ? ` (${t("card.moreDates", { count: event.sessions.length - 1 })})` : "";
  const image = event.thumbnail ?? event.image;
  const mark = marks.events[event.id] ?? NO_MARK;
  const artist = cardArtist(event); // the headliner, or the first participant (decision 3)

  const content = (
    <>
      {/* the thumbnail, against the card's top, bottom and left borders: -my-4 -ml-4 cancel the card's padding,
          self-stretch makes it as tall as the card (the card's overflow-hidden rounds its left corners). The image is
          absolute (inset-0): it fills that box but doesn't set its height, otherwise a portrait image (its natural
          ratio at 160 px wide) would make the card taller than its text. A tap on it opens the preview like the rest
          of the card */}
      <div className="relative -my-4 -ml-4 w-40 shrink-0 self-stretch">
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
          <h2 className="inline">
            {inPreview ? (
              <span className="font-semibold">{event.title}</span>
            ) : (
              <EventTitleButton eventId={event.id} href={eventDetailHref(event.id)} title={event.title} />
            )}
          </h2>
          <span className="ml-3 inline-flex h-6 items-center align-top">
            <InterestedButton eventId={event.id} title={event.title} initial={mark} loggedIn={loggedIn} small />
          </span>
        </div>
        <p className="text-sm text-zinc-500">
          {date}
          {first.time && ` ${first.time}`}
          {more} · {t(`categories.${event.category}`)}
        </p>
        {event.subtitle && <p className="text-sm">{event.subtitle}</p>}
        <p className="text-sm text-zinc-500">
          {event.location.venue}, {event.location.city}
        </p>
        {artist && (
          <p className="mt-1 flex items-center gap-1 text-sm">
            <span className="truncate">{artist.name}</span>
            <ArtistThumbs
              name={artist.name}
              initial={marks.artists[artistKey(artist.name)] ?? null}
              loggedIn={loggedIn}
              event={{ id: event.id, initial: mark }}
            />
          </p>
        )}
      </div>
      {/* the buttons on the far right (the text column above is flex-1), stacked, same width (w-24) so they line up;
          data-card-actions: a tap in this column, between or next to the buttons, doesn't open the details */}
      <div data-card-actions className="flex shrink-0 cursor-default flex-col items-end gap-2">
        {/* task 035: every event: the preview of the card's artist (no participants: the event title), on our site */}
        {!inPreview && <PreviewButton eventId={event.id} artist={previewArtist(event)} venue={venueCode(event.id)} />}
        {/* the original event page, on the organiser's site */}
        <a
          href={event.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t("card.eventLinkLabel", { title: event.title })}
          data-track="event-link"
          data-track-event={event.id}
          data-track-venue={venueCode(event.id)}
          data-track-place={inPreview ? "preview" : "card"}
          // task 036: shadcn's outline Button look (buttonVariants: its classes, on an <a>), round like ▶ Preview
          className={cn(buttonVariants({ variant: "outline" }), "h-9 w-24 rounded-full")}
        >
          {t("card.eventLink")}
        </a>
        {/* under the event link, centred and close together: the "seen" eye (grays the card out, task 028) on the
            left, ⓘ (the details) on the right */}
        <span className="flex w-24 items-center justify-center gap-5">
          <SeenButton eventId={event.id} title={event.title} initial={mark} loggedIn={loggedIn} small />
          <MoreInfoButton eventId={event.id} href={eventDetailHref(event.id)} place={inPreview ? "preview" : "card"} />
        </span>
      </div>
    </>
  );

  if (inPreview) {
    return (
      <div className="flex items-start gap-4 overflow-hidden rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">{content}</div>
    );
  }
  return (
    // decision 2 (task 028): a seen card is grayed out. The "seen" button holds the state (it can change without the
    // page being rendered again): `has-[[data-seen=true]]` = "this <li> contains an element with data-seen="true"" (CSS :has)
    <EventCardItem
      eventId={event.id}
      href={eventDetailHref(event.id)}
      // content-visibility: auto (code review, task 032): the browser skips layout and paint of the cards that are
      // off screen (up to 888 with "all"); contain-intrinsic-size = the height it assumes until a card is drawn
      // (~146px: the buttons column + padding + border), "auto" = it remembers the real height once drawn
      className="flex items-start gap-4 overflow-hidden rounded-lg border border-zinc-200 p-4 transition-opacity [contain-intrinsic-size:auto_146px] [content-visibility:auto] has-[[data-seen=true]]:opacity-50 dark:border-zinc-800"
    >
      {content}
    </EventCardItem>
  );
}
