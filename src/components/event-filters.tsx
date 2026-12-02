"use client";
// The filter bar on /events (tasks 011, 015, 016). A Client Component: it applies the filters as you go,
// without a "Filter" button:
// - a dropdown applies its new value at once
// - the search applies 1 second after the last key press (a "debounce"), or at once on Enter
// - the (x) in the search clears it, the (x) at the far right resets every filter
// Applying = router.push() to the new /events?… URL (filtersHref): a client-side navigation, so this component
// stays mounted (the search keeps its focus while you type) and only the list below is rendered again.
// Task 021: the date filter (all time / this week / this month) after the venues.
// Task 028: "show" (new events / all / seen / interested / liked / disliked artists), logged-in users only.
// Task 019: no language dropdown any more (the language button in the top bar sets it), translated strings,
// and the i18n router, which keeps the URL's language: "/events?q=jazz" → "/fr/events?q=jazz".
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { changedFilters } from "@/lib/events/changed-filters";
import { filtersHref, type FilterValues } from "@/lib/events/filters-href";
import { DEFAULT_PER_PAGE } from "@/lib/events/per-page";
import { DEFAULT_SHOW } from "@/lib/marks/filter-by-show";

interface Props {
  venues: { code: string; name: string }[];
  categories: readonly string[];
  whenOptions: readonly string[];
  perPageOptions: readonly string[];
  /** null for logged-out visitors: no "show" dropdown */
  showOptions: readonly string[] | null;
  current: { category?: string; venue?: string; q?: string; when?: string; perPage: string; show: string };
}

const SEARCH_DELAY_MS = 1000;
// flex-auto: a dropdown keeps its natural width (it wraps to the next line rather than being squashed) and,
// on a phone, grows to fill its line; from 640 px (sm:) it stays at its natural width
const field = "h-9 min-w-0 flex-auto sm:flex-none rounded border border-zinc-300 bg-transparent px-2 text-sm dark:border-zinc-700";
const roundButton =
  "inline-flex shrink-0 items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100";

function fromProps(current: Props["current"]): FilterValues {
  return {
    q: current.q ?? "",
    category: current.category ?? "",
    venue: current.venue ?? "",
    when: current.when ?? "",
    perPage: current.perPage,
    show: current.show,
  };
}

function XIcon({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function EventFilters({ venues, categories, whenOptions, perPageOptions, showOptions, current }: Props) {
  const t = useTranslations();
  const router = useRouter();
  const [values, setValues] = useState(() => fromProps(current));
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // the filters last applied: what the next change is compared with, for the statistics (task 034). Not `current`: it
  // only follows when the new list arrives, so a second quick change would send the first one again
  const applied = useRef(fromProps(current));
  const searchRef = useRef<HTMLInputElement>(null);

  // The URL can also change without this bar (browser Back / Forward): show what the page is really filtered on.
  // Not while you are typing in the search, so a list that arrives late never overwrites what you just typed.
  const key = JSON.stringify(current);
  useEffect(() => {
    const next = fromProps(JSON.parse(key));
    applied.current = next;
    setValues((v) => (document.activeElement === searchRef.current ? { ...next, q: v.q } : next));
  }, [key]);

  useEffect(() => () => clearTimeout(timer.current), []); // no pending search after leaving the page

  function apply(next: FilterValues) {
    for (const { name, data } of changedFilters(applied.current, next)) track(name, data);
    applyUntracked(next);
  }

  function applyUntracked(next: FilterValues) {
    clearTimeout(timer.current); // a dropdown change or Enter also applies the search: cancel the pending one
    applied.current = next;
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

  // one handler for the dropdowns: the <select>'s data-filter attribute says which value it changes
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
      className="flex flex-wrap items-center gap-2"
    >
      {/* on a phone the search gets its own line; from 640 px wide (sm:) it takes what is left of the line (at least
          15rem). When everything does not fit on one line, the items that don't fit wrap onto a second line */}
      <div className="relative min-w-0 basis-full sm:flex-1 sm:basis-60">
        {/* type="text", not "search": Chrome and Safari draw their own (x) in a search input, we draw ours */}
        <input
          ref={searchRef}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          value={values.q}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={t("filters.search")}
          aria-label={t("filters.search")}
          className={`${field} w-full pr-8`}
        />
        {values.q && (
          <button
            type="button"
            onClick={() => {
              apply({ ...values, q: "" });
              searchRef.current?.focus();
            }}
            data-track="search-clear"
            aria-label={t("filters.clearSearch")}
            className={`${roundButton} absolute top-1/2 right-1.5 h-6 w-6 -translate-y-1/2`}
          >
            <XIcon className="h-4 w-4" />
          </button>
        )}
      </div>
      <select data-filter="category" value={values.category} onChange={onSelectChange} aria-label={t("filters.category")} className={field}>
        <option value="">{t("filters.allCategories")}</option>
        {categories.map((c) => (
          <option key={c} value={c}>
            {t(`categories.${c}`)}
          </option>
        ))}
      </select>
      <select data-filter="venue" value={values.venue} onChange={onSelectChange} aria-label={t("filters.venue")} className={`${field} max-w-40`}>
        <option value="">{t("filters.allVenues")}</option>
        {venues.map((v) => (
          <option key={v.code} value={v.code}>
            {v.name}
          </option>
        ))}
      </select>
      {/* task 021: all time / today (task 023) / this week / this month */}
      <select data-filter="when" value={values.when} onChange={onSelectChange} aria-label={t("filters.when")} className={field}>
        <option value="">{t("filters.allTime")}</option>
        {whenOptions.map((w) => (
          <option key={w} value={w}>
            {t(`filters.when_${w}`)}
          </option>
        ))}
      </select>
      {showOptions && (
        <select data-filter="show" value={values.show} onChange={onSelectChange} aria-label={t("filters.show")} className={field}>
          {showOptions.map((o) => (
            <option key={o} value={o}>
              {t(`filters.show_${o}`)}
            </option>
          ))}
        </select>
      )}
      <select data-filter="perPage" value={values.perPage} onChange={onSelectChange} aria-label={t("filters.perPage")} className={field}>
        {perPageOptions.map((n) => (
          <option key={n} value={n}>
            {n === "all" ? t("filters.allPages") : t("filters.perPageOption", { n })}
          </option>
        ))}
      </select>
      <button
        type="button"
        // not apply(): one filters-reset, not one `filter` per cleared filter
        onClick={() => applyUntracked(fromProps({ perPage: DEFAULT_PER_PAGE, show: DEFAULT_SHOW }))}
        data-track="filters-reset"
        aria-label={t("filters.reset")}
        title={t("filters.reset")}
        className={`${roundButton} h-9 w-9 border border-zinc-300 dark:border-zinc-700`}
      >
        <XIcon className="h-5 w-5" />
      </button>
    </form>
  );
}
