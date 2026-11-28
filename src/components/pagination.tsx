// Previous / next links under the /events list (task 00012). Plain links, no JavaScript: each one is the current
// URL with only `page` changed, so the filters (q, category, venue, language, per_page) are kept.
interface Props {
  params: URLSearchParams; // the current query string
  page: number;
  pageCount: number;
}

function hrefFor(params: URLSearchParams, page: number): string {
  const next = new URLSearchParams(params); // copy: don't change the caller's object
  if (page === 1) next.delete("page"); // page 1 = the plain URL
  else next.set("page", String(page));
  const qs = next.toString();
  return qs ? `/events?${qs}` : "/events";
}

export function Pagination({ params, page, pageCount }: Props) {
  if (pageCount <= 1) return null;
  const link = "rounded border border-zinc-300 px-3 py-1 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900";
  const off = "rounded border border-zinc-200 px-3 py-1 text-zinc-400 dark:border-zinc-800";

  return (
    <nav aria-label="Pages" className="my-4 flex items-center justify-between text-sm">
      {page > 1 ? <a href={hrefFor(params, page - 1)} className={link}>← Previous</a> : <span className={off}>← Previous</span>}
      <span className="text-zinc-500">
        Page {page} of {pageCount}
      </span>
      {page < pageCount ? <a href={hrefFor(params, page + 1)} className={link}>Next →</a> : <span className={off}>Next →</span>}
    </nav>
  );
}
