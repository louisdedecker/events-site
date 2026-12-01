// One event in the /events list (task 011). A Server Component (no "use client"): just markup.
// Only the buttons inside it are Client Components: ⓘ (event-info-button.tsx) and the marks of task 028
// ("seen", "will attend", thumbs: marks/mark-buttons.tsx).
import { useTranslations } from "next-intl";
import { EventInfoButton } from "@/components/event-info-button";
import { ArtistThumbs, AttendButton, SeenButton } from "@/components/marks/mark-buttons";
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
  // first.date is "YYYY-MM-DD": parse it as noon UTC so the day never shifts with the server's time zone
  const date = new Intl.DateTimeFormat(`${language}-BE`, {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${first.date}T12:00:00Z`));
  const more = event.sessions.length > 1 ? ` (${t("card.moreDates", { count: event.sessions.length - 1 })})` : "";
  const image = event.thumbnail ?? event.image;
  const mark = marks.events[event.id] ?? NO_MARK;
  const artist = cardArtist(event); // the headliner, or the first participant (decision 3)

  return (
    // decision 2: a seen card is grayed out. The "seen" button holds the state (it can change without the page being
    // rendered again): `has-[[data-seen=true]]` = "this <li> contains an element with data-seen="true"" (CSS :has)
    <li className="flex gap-4 rounded-lg border border-zinc-200 p-3 transition-opacity has-[[data-seen=true]]:opacity-50 dark:border-zinc-800">
      {/* the thumbnail opens the same link as the title; tabIndex -1 + aria-hidden: keyboard and
          screen-reader users already have the title link, so this one doesn't add a duplicate stop */}
      <a href={event.url} target="_blank" rel="noopener noreferrer" tabIndex={-1} aria-hidden="true" className="shrink-0">
        {image ? (
          // next/image would need every venue's image domain in next.config.ts (task 011, decision 6)
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" loading="lazy" className="h-24 w-24 rounded object-cover hover:opacity-80" />
        ) : (
          <div className="h-24 w-24 rounded bg-zinc-100 dark:bg-zinc-900" />
        )}
      </a>
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold">
          <a href={event.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
            {event.title}
          </a>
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
            <ArtistThumbs name={artist.name} initial={marks.artists[artistKey(artist.name)] ?? null} loggedIn={loggedIn} />
          </p>
        )}
      </div>
      {/* the buttons on the far right (the text column above is flex-1), stacked, same width (w-24) so they line up */}
      <div className="flex shrink-0 flex-col items-end gap-2">
        {/* concerts only (documentation/specs/website-specs.md): listen to the artist before buying a ticket */}
        {event.category === "concert" && (
          <a
            href={youtubeSearchUrl(event.title)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("card.playLabel", { title: event.title })}
            className="inline-flex h-9 w-24 items-center justify-center gap-1 rounded-full bg-red-600 text-sm font-medium text-white hover:bg-red-700"
          >
            <span aria-hidden="true">▶</span> {t("card.play")}
          </a>
        )}
        {/* opens the details in an overlay above the list (task 014); a client button, not a link (task 015) */}
        <EventInfoButton href={eventDetailHref(event.id)} title={event.title} />
        {/* task 028: "seen" (grays the card out) and "will attend" (green), side by side on one line */}
        <div className="flex gap-2">
          <SeenButton eventId={event.id} title={event.title} initial={mark} loggedIn={loggedIn} />
          <AttendButton eventId={event.id} title={event.title} initial={mark} loggedIn={loggedIn} />
        </div>
      </div>
    </li>
  );
}
