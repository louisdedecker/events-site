// The filter form on /events (task 00011). A plain <form method="get">: submitting it makes the browser load
// /events?q=…&category=…&venue=…&language=…, so it works without JavaScript. defaultValue shows the current filters.
// Empty values (?category=&venue=) are fine: parseCategory / sanitize turn "" into undefined (= all).
// There is no `page` field (task 00012): submitting new filters always goes back to page 1.
import { eventCategory } from "@/db/schema";
import { PER_PAGE_OPTIONS, type PerPage } from "@/lib/events/params";

interface Props {
  venues: { code: string; name: string }[];
  current: { category?: string; venue?: string; q?: string; language: string; perPage: PerPage };
}

const field = "rounded border border-zinc-300 bg-transparent px-2 py-1 dark:border-zinc-700";

export function EventFilters({ venues, current }: Props) {
  return (
    <form method="get" action="/events" className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col text-sm">
        Search
        <input type="search" name="q" defaultValue={current.q} className={field} />
      </label>
      <label className="flex flex-col text-sm">
        Category
        <select name="category" defaultValue={current.category ?? ""} className={field}>
          <option value="">All</option>
          {eventCategory.enumValues.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col text-sm">
        Venue
        <select name="venue" defaultValue={current.venue ?? ""} className={field}>
          <option value="">All</option>
          {venues.map((v) => (
            <option key={v.code} value={v.code}>
              {v.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col text-sm">
        Language
        <select name="language" defaultValue={current.language} className={field}>
          <option value="en">EN</option>
          <option value="fr">FR</option>
          <option value="nl">NL</option>
        </select>
      </label>
      <label className="flex flex-col text-sm">
        Per page
        <select name="per_page" defaultValue={current.perPage} className={field}>
          {PER_PAGE_OPTIONS.map((n) => (
            <option key={n} value={n}>
              {n === "all" ? "All" : n}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className="rounded bg-zinc-900 px-3 py-1 text-white dark:bg-zinc-100 dark:text-black">
        Filter
      </button>
      {/* a full page load on purpose, not <Link>: a client-side navigation keeps this form mounted, and its
          defaultValue inputs would keep showing the old filters */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/events" className="text-sm underline">
        Reset
      </a>
    </form>
  );
}
