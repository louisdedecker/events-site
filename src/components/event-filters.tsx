// The filter form on /events (task 00011). A plain <form method="get">: submitting it makes the browser load
// /events?q=…&category=…&venue=…&language=…, so it works without JavaScript. defaultValue shows the current filters.
// Empty values (?category=&venue=) are fine: parseCategory / sanitize turn "" into undefined (= all).
// There is no `page` field (task 00012): submitting new filters always goes back to page 1.
// No visible labels (task 00015): the placeholder / first option says what a field is ("All categories"), and
// aria-label gives screen readers the name a <label> used to give.
import { eventCategory } from "@/db/schema";
import { PER_PAGE_OPTIONS, type PerPage } from "@/lib/events/params";

interface Props {
  venues: { code: string; name: string }[];
  current: { category?: string; venue?: string; q?: string; language: string; perPage: PerPage };
}

const field = "h-9 rounded border border-zinc-300 bg-transparent px-2 text-sm dark:border-zinc-700";

export function EventFilters({ venues, current }: Props) {
  return (
    <form method="get" action="/events" className="flex flex-wrap items-center gap-3">
      <input type="search" name="q" defaultValue={current.q} placeholder="Search" aria-label="Search" className={field} />
      <select name="category" defaultValue={current.category ?? ""} aria-label="Category" className={field}>
        <option value="">All categories</option>
        {eventCategory.enumValues.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
      <select name="venue" defaultValue={current.venue ?? ""} aria-label="Venue" className={field}>
        <option value="">All venues</option>
        {venues.map((v) => (
          <option key={v.code} value={v.code}>
            {v.name}
          </option>
        ))}
      </select>
      <select name="language" defaultValue={current.language} aria-label="Language" className={field}>
        <option value="en">EN</option>
        <option value="fr">FR</option>
        <option value="nl">NL</option>
      </select>
      <select name="per_page" defaultValue={current.perPage} aria-label="Results per page" className={field}>
        {PER_PAGE_OPTIONS.map((n) => (
          <option key={n} value={n}>
            {n === "all" ? "All pages" : `${n} per page`}
          </option>
        ))}
      </select>
      <button type="submit" className="h-9 rounded bg-zinc-900 px-3 text-sm text-white dark:bg-zinc-100 dark:text-black">
        Filter
      </button>
      {/* a full page load on purpose, not <Link>: a client-side navigation keeps this form mounted, and its
          defaultValue inputs would keep showing the old filters */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a
        href="/events"
        aria-label="Reset filters"
        title="Reset filters"
        className="inline-flex h-9 w-9 items-center justify-center rounded border border-zinc-300 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-900"
      >
        {/* "rotate counter-clockwise" arrow, inline SVG: no icon library needed */}
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5" />
        </svg>
      </a>
    </form>
  );
}
