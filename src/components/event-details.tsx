// The full detail view of one event, shown in the card's overlay (<InfoDialog>). A Server Component:
// it only turns the Event (types/events-entities.ts) into markup; every optional field is left out when missing.
// Task 019: the labels come from translations/<locale>.json ("details" section). The helpers below get the translate
// function `t` as a parameter, so the tests can pass one built from the real English strings.
import { useTranslations } from "next-intl";
import { dateFormat, moneyFormat, utcNoon } from "@/lib/intl-formats";
import { ArtistThumbs, InterestedButton, SeenButton } from "@/components/marks/mark-buttons";
import { venueCode } from "@/lib/events/venue-code";
import { artistKey } from "@/lib/marks/artists";
import { NO_MARK, type EventMark, type UserMarks } from "@/lib/marks/types";
import type { Event, Price, Session, SessionStatus } from "@/types/events-entities";

/** t("rows.director") → "Director" (en) / "Réalisation" (fr); t("dateCount", { count: 3 }) → "3 dates". */
export type Translate = (key: string, values?: Record<string, string | number>) => string;

/** "sold_out" → "Sold out"; "unknown" → "" (nothing to show). */
export function statusLabel(status: SessionStatus, t: Translate): string {
  return status === "unknown" ? "" : t(`status.${status}`);
}

/** [{label: "Presale", amount: 25, …}] → "Presale €25.00"; several prices joined with " · ". */
export function formatPrices(prices: Price[], language: string): string {
  const money = moneyFormat(language);
  return prices.map((p) => `${p.label ? `${p.label} ` : ""}${money.format(p.amount)}`).join(" · ");
}

/** 135 → "2h15", 45 → "45 min". */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const m = minutes % 60;
  return `${Math.floor(minutes / 60)}h${m ? String(m).padStart(2, "0") : ""}`;
}

/**
 * The date line under the title (task 018).
 * One session → "Saturday, 28 November 2026 · 20:00". Several → "28 November – 3 December 2026 · 3 dates"
 * (first to last day; Intl's formatRange() writes the shared month/year only once).
 */
export function headerDate(sessions: Session[], language: string, t: Translate): string {
  const days = sessions.map((s) => s.date).sort();
  const first = days[0];
  const last = days[days.length - 1];
  const full = dateFormat(language, "long");

  if (sessions.length === 1) return [full.format(utcNoon(first)), sessions[0].time].filter(Boolean).join(" · ");

  const count = t("dateCount", { count: sessions.length });
  if (first === last) return `${full.format(utcNoon(first))} · ${count}`;
  const range = dateFormat(language, "range");
  return `${range.formatRange(utcNoon(first), utcNoon(last))} · ${count}`;
}

/** The category-specific `details`, flattened to label/value rows (only the fields that are present). */
export function detailRows(event: Event, t: Translate): [string, string][] {
  const rows: [string, string | undefined][] = [];
  switch (event.category) {
    case "movie": {
      const d = event.details;
      rows.push(
        [t("rows.originalTitle"), d?.originalTitle],
        [t("rows.director"), d?.directors?.join(", ")],
        [t("rows.cast"), d?.cast?.join(", ")],
        [t("rows.year"), d?.year?.toString()],
        [t("rows.duration"), d?.duration ? formatDuration(d.duration) : undefined],
        [t("rows.countries"), d?.countries?.join(", ")],
        [t("rows.languages"), d?.languages?.join(", ")],
        [t("rows.ageRating"), d?.ageRating],
      );
      break;
    }
    case "theatre":
    case "comedy":
    case "dance": {
      const d = event.details;
      rows.push(
        [t("rows.company"), d?.company],
        [t("rows.createdBy"), d?.creators?.join(", ")],
        [t("rows.duration"), d?.duration ? formatDuration(d.duration) : undefined],
        [t("rows.subtitles"), d?.subtitles?.join(", ")],
      );
      break;
    }
    case "exhibition": {
      const d = event.details;
      rows.push([t("rows.artists"), d?.artists?.join(", ")], [t("rows.openingHours"), d?.openingHours]);
      break;
    }
  }
  rows.push([t("rows.language"), event.language]);
  return rows.filter((r): r is [string, string] => !!r[1]);
}

interface Props {
  event: Event;
  language: string;
  /** Task 028: the mark buttons ("seen", "interested", thumbs per participant); logged out they go to the login page. */
  loggedIn: boolean;
  marks: UserMarks;
}

export function EventDetails({ event, language, loggedIn, marks }: Props) {
  const t = useTranslations("details");
  const tc = useTranslations("categories");
  const rows = detailRows(event, t);
  const image = event.image ?? event.thumbnail;
  const { venue, city, address } = event.location;
  const mark = marks.events[event.id] ?? NO_MARK;

  return (
    <article className="flex flex-col gap-4">
      {image && (
        // task 020: the big image opens the event's page on the source site (same link as "View on …")
        <a
          href={event.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t("viewOn", { venue })}
          data-track="event-link"
          data-track-event={event.id}
          data-track-venue={venueCode(event.id)}
          data-track-place="details-image"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- same reason as in event-card.tsx */}
          <img src={image} alt="" loading="lazy" className="max-h-72 w-full rounded object-cover hover:opacity-90" />
        </a>
      )}
      {/* task 020: title, then date, then "type – location" */}
      <header>
        {/* the "interested" heart and the "seen" eye right after the title, in its line of text, like on the card
            (event-card.tsx): a long title wraps and the icons follow its last line. 28px tall = the title's line */}
        <div>
          <h2 className="inline text-xl font-semibold">{event.title}</h2>
          {/* on a phone gap-6: the two 44px tap areas (mark-buttons.tsx, M20 of feature 002) don't overlap */}
          <span className="ml-3 inline-flex h-7 items-center gap-4 align-top max-sm:gap-6">
            <InterestedButton eventId={event.id} title={event.title} initial={mark} loggedIn={loggedIn} small />
            <SeenButton eventId={event.id} title={event.title} initial={mark} loggedIn={loggedIn} small />
          </span>
        </div>
        <p className="font-medium">{headerDate(event.sessions, language, t)}</p>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          <span className="capitalize">{tc(event.category)}</span>
          {" – "}
          {[venue, address, city].filter(Boolean).join(", ")}
        </p>
        {event.subtitle && <p className="mt-1">{event.subtitle}</p>}
      </header>

      {event.description && <p className="text-sm whitespace-pre-line">{event.description}</p>}

      {event.tags && (
        <ul className="flex flex-wrap gap-1">
          {event.tags.map((t) => (
            <li key={t} className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs dark:bg-zinc-800">
              {t}
            </li>
          ))}
        </ul>
      )}

      {rows.length > 0 && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-zinc-500 dark:text-zinc-400">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}

      <section>
        <h3 className="mb-2 font-semibold">{event.sessions.length > 1 ? t("dateCount", { count: event.sessions.length }) : t("date")}</h3>
        <ul className="flex flex-col gap-2">
          {event.sessions.map((s, i) => (
            <SessionRow
              key={`${s.start}-${s.room ?? ""}-${i}`}
              session={s}
              language={language}
              loggedIn={loggedIn}
              marks={marks}
              eventMark={{ id: event.id, initial: mark }}
            />
          ))}
        </ul>
      </section>

      <a
        href={event.url}
        target="_blank"
        rel="noopener noreferrer"
        data-track="event-link"
        data-track-event={event.id}
        data-track-venue={venueCode(event.id)}
        data-track-place="details-link"
        className="self-start text-sm font-medium underline hover:no-underline"
      >
        {t("viewOn", { venue })}
      </a>
    </article>
  );
}

interface SessionRowProps {
  session: Session;
  language: string;
  loggedIn: boolean;
  marks: UserMarks;
  /** the event and its mark: disliking a participant marks the event as seen */
  eventMark: { id: string; initial: EventMark };
}

function SessionRow({ session: s, language, loggedIn, marks, eventMark }: SessionRowProps) {
  const t = useTranslations("details");
  const date = dateFormat(language, "long").format(utcNoon(s.date));
  const status = statusLabel(s.status, t);
  const muted = s.status === "cancelled" || s.status === "sold_out";

  return (
    <li className="rounded border border-zinc-200 p-2 text-sm dark:border-zinc-800">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className={muted ? "text-zinc-500 dark:text-zinc-400 line-through" : "font-medium"}>
          {date}
          {s.time && ` · ${s.time}`}
          {s.doors && ` (${t("doors", { time: s.doors })})`}
          {s.room && ` · ${s.room}`}
        </span>
        {status && <span className="text-xs text-zinc-500 dark:text-zinc-400 uppercase">{status}</span>}
      </div>
      {s.attributes && <p className="text-zinc-500 dark:text-zinc-400">{s.attributes.join(", ")}</p>}
      {/* task 028: one line per participant, thumbs up / down right of the name (decision 3: every participant) */}
      {s.participants && (
        <ul className="my-1 flex flex-col gap-0.5">
          {s.participants.map((p, i) => (
            <li key={`${p.name}-${i}`} className="flex items-center gap-1">
              <span>{[p.name, p.role && `(${p.role})`, p.time, p.area].filter(Boolean).join(" ")}</span>
              <ArtistThumbs
                name={p.name}
                initial={marks.artists[artistKey(p.name)] ?? null}
                loggedIn={loggedIn}
                event={eventMark}
              />
            </li>
          ))}
        </ul>
      )}
      {s.prices && <p className="text-zinc-500 dark:text-zinc-400">{formatPrices(s.prices, language)}</p>}
      {s.ticketUrl && !muted && (
        <a
          href={s.ticketUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-track="ticket-link"
          data-track-event={eventMark.id}
          data-track-venue={venueCode(eventMark.id)}
          className="underline hover:no-underline"
        >
          {t("tickets")}
        </a>
      )}
    </li>
  );
}
