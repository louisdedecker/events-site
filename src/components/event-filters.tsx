"use client";
// The filter bar on /events (tasks 00011, 00015, 00016). A Client Component: it applies the filters as you go,
// without a "Filter" button:
// - a dropdown applies its new value at once
// - the search applies 1 second after the last key press (a "debounce"), or at once on Enter
// - the (x) in the search clears it, the (x) at the far right resets every filter
// Applying = router.push() to the new /events?… URL (filtersHref): a client-side navigation, so this component
// stays mounted (the search keeps its focus while you type) and only the list below is rendered again.
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { filtersHref, type FilterValues } from "@/lib/events/filters-href";

interface Props {
  venues: { code: string; name: string }[];
  categories: readonly string[];
  perPageOptions: readonly string[];
  current: { category?: string; venue?: string; q?: string; language: string; perPage: string };
}

const SEARCH_DELAY_MS = 1000;
const field = "h-9 min-w-0 flex-1 sm:flex-none rounded border border-zinc-300 bg-transparent px-2 text-sm dark:border-zinc-700";
const roundButton =
  "inline-flex shrink-0 items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100";

function fromProps(current: Props["current"]): FilterValues {
  return {
    q: current.q ?? "",
    category: current.category ?? "",
    venue: current.venue ?? "",
    language: current.language,
    perPage: current.perPage,
  };
}

function XIcon({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function EventFilters({ venues, categories, perPageOptions, current }: Props) {
  const router = useRouter();
  const [values, setValues] = useState(() => fromProps(current));
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const searchRef = useRef<HTMLInputElement>(null);

  // The URL can also change without this bar (browser Back / Forward): show what the page is really filtered on.
  // Not while you are typing in the search, so a list that arrives late never overwrites what you just typed.
  const key = JSON.stringify(current);
  useEffect(() => {
    const next = fromProps(JSON.parse(key));
    setValues((v) => (document.activeElement === searchRef.current ? { ...next, q: v.q } : next));
  }, [key]);

  useEffect(() => () => clearTimeout(timer.current), []); // no pending search after leaving the page

  function apply(next: FilterValues) {
    clearTimeout(timer.current); // a dropdown change or Enter also applies the search: cancel the pending one
    setValues(next);
    // scroll: false → stay at the filter bar; the list under it changes
    router.push(filtersHref(next), { scroll: false });
  }

  function onSearchChange(q: string) {
    const next = { ...values, q };
    setValues(next);
    clearTimeout(timer.current); // every key press restarts the 1 second wait
    timer.current = setTimeout(() => apply(next), SEARCH_DELAY_MS);
  }

  // one handler for the 4 dropdowns: the <select>'s data-filter attribute says which value it changes
  function onSelectChange(e: React.ChangeEvent<HTMLSelectElement>) {
    apply({ ...values, [e.target.dataset.filter as keyof FilterValues]: e.target.value });
  }

  return (
    // still a <form>: Enter in the search submits it; onSubmit applies at once instead of a page load
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        apply(values);
      }}
      className="flex flex-wrap items-center gap-2 sm:flex-nowrap"
    >
      {/* one line from 640 px wide (sm:); on a phone the search gets its own row and the dropdowns share the next */}
      <div className="relative min-w-0 basis-full sm:flex-1 sm:basis-auto">
        {/* type="text", not "search": Chrome and Safari draw their own (x) in a search input, we draw ours */}
        <input
          ref={searchRef}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          value={values.q}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search"
          aria-label="Search"
          className={`${field} w-full pr-8`}
        />
        {values.q && (
          <button
            type="button"
            onClick={() => {
              apply({ ...values, q: "" });
              searchRef.current?.focus();
            }}
            aria-label="Clear search"
            className={`${roundButton} absolute top-1/2 right-1.5 h-6 w-6 -translate-y-1/2`}
          >
            <XIcon className="h-4 w-4" />
          </button>
        )}
      </div>
      <select data-filter="category" value={values.category} onChange={onSelectChange} aria-label="Category" className={field}>
        <option value="">All categories</option>
        {categories.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
      <select data-filter="venue" value={values.venue} onChange={onSelectChange} aria-label="Venue" className={`${field} max-w-40`}>
        <option value="">All venues</option>
        {venues.map((v) => (
          <option key={v.code} value={v.code}>
            {v.name}
          </option>
        ))}
      </select>
      <select data-filter="language" value={values.language} onChange={onSelectChange} aria-label="Language" className={field}>
        <option value="en">EN</option>
        <option value="fr">FR</option>
        <option value="nl">NL</option>
      </select>
      <select data-filter="perPage" value={values.perPage} onChange={onSelectChange} aria-label="Results per page" className={field}>
        {perPageOptions.map((n) => (
          <option key={n} value={n}>
            {n === "all" ? "All pages" : `${n} per page`}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => apply(fromProps({ language: "en", perPage: "100" }))}
        aria-label="Reset filters"
        title="Reset filters"
        className={`${roundButton} h-9 w-9 border border-zinc-300 dark:border-zinc-700`}
      >
        <XIcon className="h-5 w-5" />
      </button>
    </form>
  );
}
