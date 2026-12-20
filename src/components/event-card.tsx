// One event in the /events list (task 011). A Server Component (no "use client"): just markup.
// Its look is the shared <EventCell> (event-cell/, feature 005); this file adds what the site does with it: the marks
// (marks/mark-buttons.tsx), the preview (artist-preview.tsx), the links of the tags, the analytics. Only those parts
// are Client Components.
// `inPreview` (task 035): the same card at the top of the preview pop-up.
import { PreviewButton, type PreviewItem } from "@/components/artist-preview";
import { EventCell, EventCellPreviewBox } from "@/components/event-cell/event-cell";
import { EventCardItem, TagLink } from "@/components/event-card-opener";
import { ArtistThumbs, InterestedButton, SeenCorner } from "@/components/marks/mark-buttons";
import { previewArtist, toCellEvent } from "@/lib/events/cell-event";
import { tagHref } from "@/lib/events/filters-href";
import { venueCode } from "@/lib/events/venue-code";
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
  /** Task 035: the copy of the card at the top of the preview pop-up: a plain <div> (not the list's <li>), no
   *  ▶ button; what else differs: EventCell. */
  inPreview?: boolean;
}

/** Task 035: an event of the page as the preview pop-up shows it, with its card (every category has a preview). */
export function eventPreviewItem({ event, language, loggedIn, marks, sort }: Props): PreviewItem {
  return {
    eventId: event.id,
    artist: previewArtist(toCellEvent(event)),
    mark: marks.events[event.id] ?? NO_MARK,
    card: <EventCard event={event} language={language} loggedIn={loggedIn} marks={marks} sort={sort} inPreview />,
  };
}

export function EventCard({ event, language, loggedIn, marks, sort, inPreview = false }: Props) {
  const cell = toCellEvent(event);
  const markProps = { eventId: event.id, title: event.title, initial: marks.events[event.id] ?? NO_MARK, loggedIn };
  const venue = venueCode(event.id);

  const content = (
    <EventCell
      event={cell}
      language={language}
      inPreview={inPreview}
      seenCorner={<SeenCorner {...markProps} />}
      heart={<InterestedButton {...markProps} />}
      thumbs={(name) => (
        <ArtistThumbs name={name} initial={marks.artists[artistMatchKey(name)] ?? null} loggedIn={loggedIn} />
      )}
      previewButton={<PreviewButton eventId={event.id} artist={previewArtist(cell)} venue={venue} />}
      // a tag is a link to the events with that tag (in the pop-up, the pop-up closes)
      tag={(tag) => <TagLink tag={tag} href={tagHref(tag, sort)} />}
      linkData={{
        event: {
          "data-track": "event-link",
          "data-track-event": event.id,
          "data-track-venue": venue,
          "data-track-place": inPreview ? "preview" : "card",
          "data-track-sold-out": cell.soldOut || undefined,
        },
        youtube: { "data-track": "youtube-link", "data-track-source": "card" },
        spotify: { "data-track": "spotify-link", "data-track-place": "card" },
      }}
    />
  );

  return inPreview ? (
    <EventCellPreviewBox>{content}</EventCellPreviewBox>
  ) : (
    <EventCardItem eventId={event.id}>{content}</EventCardItem>
  );
}
