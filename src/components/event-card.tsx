// One event in the /events list (task 011). A Server Component (no "use client"): just markup.
// Only some parts are Client Components: the <li> and the title, which open the details (event-card-opener.tsx) and the marks of task 028
// ("seen", "interested", thumbs: marks/mark-buttons.tsx).
import { useTranslations } from "next-intl";
import { dateFormat, utcNoon } from "@/lib/intl-formats";
import { EventCardItem, EventTitleButton } from "@/components/event-card-opener";
import { ArtistThumbs, InterestedButton, SeenButton } from "@/components/marks/mark-buttons";
import { venueCode } from "@/lib/events/venue-code";
import { artistKey, cardArtist } from "@/lib/marks/artists";
import { NO_MARK, type UserMarks } from "@/lib/marks/types";
import type { Event } from "@/types/events-entities";

/** YouTube search for the event title, e.g. "Arctic Monkeys" → …/results?search_query=Arctic%20Monkeys */
export function youtubeSearchUrl(title: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(title)}`;
}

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
}

export function EventCard({ event, language, loggedIn, marks }: Props) {
  const t = useTranslations();
  const first = event.sessions[0];
  // first.date is "YYYY-MM-DD", shown at noon UTC; the formatter is built once and reused (lib/intl-formats.ts)
  const date = dateFormat(language, "short").format(utcNoon(first.date));
  const more = event.sessions.length > 1 ? ` (${t("card.moreDates", { count: event.sessions.length - 1 })})` : "";
  const image = event.thumbnail ?? event.image;
  const mark = marks.events[event.id] ?? NO_MARK;
  const artist = cardArtist(event); // the headliner, or the first participant (decision 3)

  return (
    // decision 2: a seen card is grayed out. The "seen" button holds the state (it can change without the page being
    // rendered again): `has-[[data-seen=true]]` = "this <li> contains an element with data-seen="true"" (CSS :has)
    <EventCardItem
      eventId={event.id}
      href={eventDetailHref(event.id)}
      // content-visibility: auto (code review, task 032): the browser skips layout and paint of the cards that are
      // off screen (up to 888 with "all"); contain-intrinsic-size = the height it assumes until a card is drawn
      // (~122px: 96px image + padding + border), "auto" = it remembers the real height once drawn
      className="flex items-start gap-4 rounded-lg border border-zinc-200 p-3 transition-opacity [contain-intrinsic-size:auto_122px] [content-visibility:auto] has-[[data-seen=true]]:opacity-50 dark:border-zinc-800"
    >
      {/* the thumbnail, at the top of the card; a tap on it opens the details like the rest of the card */}
      <div className="shrink-0">
        {image ? (
          // next/image would need every venue's image domain in next.config.ts (task 011, decision 6)
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" loading="lazy" className="h-24 w-24 rounded object-cover" />
        ) : (
          <div className="h-24 w-24 rounded bg-zinc-100 dark:bg-zinc-900" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <h2>
          <EventTitleButton eventId={event.id} href={eventDetailHref(event.id)} title={event.title} />
        </h2>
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
        {/* concerts only (documentation/specs/website-specs.md): listen to the artist before buying a ticket */}
        {event.category === "concert" && (
          <a
            href={youtubeSearchUrl(event.title)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("card.playLabel", { title: event.title })}
            data-track="play"
            data-track-event={event.id}
            data-track-venue={venueCode(event.id)}
            className="inline-flex h-9 w-24 items-center justify-center gap-1 rounded-full bg-red-600 text-sm font-medium text-white hover:bg-red-700"
          >
            <span aria-hidden="true">▶</span> {t("card.play")}
          </a>
        )}
        {/* the original event page, on the organiser's site (the details open with a tap on the card) */}
        <a
          href={event.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t("card.eventLinkLabel", { title: event.title })}
          data-track="event-link"
          data-track-event={event.id}
          data-track-venue={venueCode(event.id)}
          data-track-place="card"
          className="inline-flex h-9 w-24 shrink-0 items-center justify-center rounded-full border border-zinc-300 text-sm font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-900"
        >
          {t("card.eventLink")}
        </a>
        {/* task 028: the "interested" heart on the left edge, the "seen" eye (grays the card out) on the right edge
            (w-24 like the pills); each tap area is 12px (half the 24px icon) wider, towards the centre */}
        <div className="flex w-24 items-center justify-between">
          <InterestedButton
            eventId={event.id}
            title={event.title}
            initial={mark}
            loggedIn={loggedIn}
            className="pr-3"
          />
          <SeenButton eventId={event.id} title={event.title} initial={mark} loggedIn={loggedIn} className="pl-3" />
        </div>
      </div>
    </EventCardItem>
  );
}
