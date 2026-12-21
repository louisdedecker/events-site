// GET /<locale>/events (task 011; language in the URL since task 019): the public list of current events,
// filters in the query string. Calls getEvents() directly (same app, no HTTP round trip to /api/events).
import { useTranslations } from "next-intl";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PreviewProvider } from "@/components/artist-preview";
import { EventCard, eventPreviewItem } from "@/components/event-card";
import { EventFilters } from "@/components/event-filters";
import { hrefFor, Pagination } from "@/components/pagination";
import { MarksOwner } from "@/components/marks/marks-context";
import { categoriesOf } from "@/lib/events/categories";
import { tagsOf } from "@/lib/events/tags";
import { filterEvents } from "@/lib/events/filter-events";
import { getEvents } from "@/lib/events/get-events";
import { paginate } from "@/lib/events/paginate";
import { WHEN_OPTIONS } from "@/lib/events/date-range";
import { PER_PAGE_OPTIONS, parseCategory, parsePage, parsePerPage, parseSearch, parseShow, parseSort, parseTag, parseWhen, sanitize } from "@/lib/events/params";
import { filterByShow, SHOW_OPTIONS } from "@/lib/marks/filter-by-show";
import { SORT_OPTIONS, sortEvents } from "@/lib/marks/sort-events";
import { Link } from "@/i18n/navigation";
import { NO_MARK } from "@/lib/marks/types";
import { getViewer } from "@/lib/marks/viewer";
import { getVenues } from "@/lib/venues/get-venues";
import { siteTitleKey } from "@/lib/site-title";

// The browser tab: the same title as the top bar, in the site's language ("Events in Belgium", "Concerts en
// Belgique"…), absolute: without the layout's "%s · Events in Belgium" template. Reading searchParams makes the metadata wait for
// the request; the list does too (inside its <Suspense>), so it streams in with it (docs: generateMetadata, "With
// Cache Components")
export async function generateMetadata({ searchParams }: PageProps<"/[locale]/events">): Promise<Metadata> {
  const [category, t] = await Promise.all([searchParams.then((s) => s.category), getTranslations("siteTitle")]);
  return { title: { absolute: t(siteTitleKey(typeof category === "string" ? category : undefined)) } };
}

// Static shell: rendered once per language, served instantly. With Cache Components, reading searchParams is request
// data: it must happen inside <Suspense>, otherwise the build fails ("Uncached data was accessed outside of <Suspense>").
export default function EventsPage({ params, searchParams }: PageProps<"/[locale]/events">) {
  // useTranslations in a Server Component that isn't async; the language comes from the URL (src/i18n/request.ts)
  const t = useTranslations("events");
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      {/* no <h1> "Events" any more: the top bar names the site; the browser tab keeps the title (generateMetadata) */}
      <Suspense fallback={<p>{t("loading")}</p>}>
        <EventsList params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function EventsList({ params, searchParams }: Pick<PageProps<"/[locale]/events">, "params" | "searchParams">) {
  // the site's language is also the language of the event texts (task 019; the API keeps its ?language=)
  const [{ locale: language }, t] = await Promise.all([params, getTranslations("events")]);
  // searchParams is a Promise (Next 15+); a value can be string | string[] → copy into URLSearchParams,
  // so the page uses exactly the same parse* functions as the API
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    for (const v of [value ?? []].flat()) query.append(key, v);
  }
  const venue = sanitize(query.get("venue"));
  const category = parseCategory(query);
  const q = parseSearch(query);
  const when = parseWhen(query);
  const perPage = parsePerPage(query);
  const tag = parseTag(query); // the tag filter (2026-12-16): ?tag=Pop, from the filters or a tag in the preview

  // the queries are independent: run them at the same time. getViewer: the session cookie + the user's marks (task 028).
  // It also waits for a real visitor (connection(), session.ts), which filterEvents() below needs: it reads today's date
  const [current, venues, viewer] = await Promise.all([getEvents({ language, venue }), getVenues(), getViewer()]);
  const { loggedIn, userId, marks } = viewer;
  // task 028: "show" (new / all / seen…) only for logged-in users; logged out, every event is shown, as before
  const show = parseShow(query);
  const sort = parseSort(query); // feature 004: "for you" or by date; logged out, always by date
  // task 022: the site never shows events whose dates are all before today (the API still returns them)
  const all = filterEvents(current, { upcoming: true });
  // every filter but the tag: the tags the Filters offer are those of these events (none → no tag filter shown)
  const untagged = filterByShow(filterEvents(all, { category, q, when, inDescription: false }), loggedIn ? show : "all", marks);
  const filtered = tag ? filterEvents(untagged, { tag }) : untagged;
  const reaction = loggedIn ? ({ liked: "like", disliked: "dislike" } as const)[show as string] : undefined;
  const emptyList = reaction && !Object.values(marks.artists).includes(reaction) ? reaction : undefined;
  const sorted = sortEvents(filtered, loggedIn ? sort : "date", marks);
  // task 012: render only one page of cards (888 cards = ~2 MB of HTML); the filters still run on the full list
  const { items: events, page, pageCount, total, from, to } = paginate(sorted, perPage, parsePage(query));

  return (
    <>
      {/* the taps kept in the browser belong to this user: forgotten after a logout (marks-context.tsx) */}
      <MarksOwner userId={userId} />
      {/* categories: only those with events (in the chosen venue) → no option that shows an empty list (task 016).
          The lists are passed in: EventFilters is a Client Component, it doesn't import server code */}
      <EventFilters
        venues={venues}
        categories={categoriesOf(all, category)}
        // the tags of the events the other filters keep, most used first
        tags={tagsOf(untagged, tag)}
        // "Show 85 results" in the phone's panel: the list behind it is already filtered
        total={total}
        whenOptions={WHEN_OPTIONS}
        perPageOptions={PER_PAGE_OPTIONS}
        // null: logged out, no "show" dropdown (decision 5)
        showOptions={loggedIn ? SHOW_OPTIONS : null}
        sortOptions={loggedIn ? SORT_OPTIONS : null}
        current={{ category, venue, q, when, perPage, show, sort, tag }}
      />
      <p className="my-4 text-sm text-zinc-500 dark:text-zinc-400">
        {t("count", { total })}
        {pageCount > 1 && ` · ${t("showing", { from, to })}`}
      </p>
      {total === 0 ? (
        // liked / disliked artists without any yet: where to list them (feature 004, M12)
        emptyList ? (
          <p>
            {t(emptyList === "like" ? "noLiked" : "noDisliked")}{" "}
            <Link
              href={`/profile/artists?artists=${show}`} // the Your artists tab, on that list
              data-track="your-artists-profile"
              className="text-primary underline"
            >
              {t("addArtists")}
            </Link>
          </p>
        ) : (
          <p>{t("empty")}</p>
        )
      ) : (
        // task 035: one preview pop-up for the list; its ‹ › arrows walk through the events of this page
        <PreviewProvider
          items={events.map((e) => eventPreviewItem({ event: e, language, loggedIn, marks, sort }))}
          loggedIn={loggedIn}
          // after the last event of the page, the arrow loads the next page. With "new events", the events seen in
          // the pop-up leave the list: the SAME page number, rendered again, holds the next events
          prevHref={page > 1 ? hrefFor(query, page - 1) : null}
          nextHref={page < pageCount ? hrefFor(query, loggedIn && show === "new" ? page : page + 1) : null}
          // "Event 3 / 78" in the pop-up: its place in the whole filtered list (from: 1-based first of this page)
          offset={from - 1}
          total={total}
        >
          <ul className="flex flex-col gap-3">
            {events.map((e) => (
              <EventCard key={e.id} event={e} language={language} loggedIn={loggedIn} marks={marks} sort={sort} />
            ))}
          </ul>
        </PreviewProvider>
      )}
      <Pagination
        params={query}
        page={page}
        pageCount={pageCount}
        // decision 6 (task 028): logged in, "Mark all events as seen" left of "Next". With "new events", the seen ones
        // leave the list: the same page is rendered again
        markSeen={
          loggedIn
            ? { events: Object.fromEntries(events.map((e) => [e.id, marks.events[e.id] ?? NO_MARK])), refresh: show === "new" }
            : undefined
        }
      />
    </>
  );
}
