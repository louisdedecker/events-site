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
// Task 036: shadcn/ui components (Input, Select, Button, src/components/ui/), lucide icons on the "show" options.
import { EyeIcon, HeartIcon, ListIcon, SparklesIcon, ThumbsDownIcon, ThumbsUpIcon, XIcon, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { changedFilters } from "@/lib/events/changed-filters";
import { filtersHref, type FilterValues } from "@/lib/events/filters-href";
import { DEFAULT_PER_PAGE } from "@/lib/events/per-page";
import { DEFAULT_SHOW, type Show } from "@/lib/marks/filter-by-show";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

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
// on a phone, grows to fill its line; from 640 px (sm:) it stays at its natural width. data-[size=default]:h-9:
// shadcn's trigger is 32px tall by default, the bar's fields are 36px
const field = "min-w-0 flex-auto sm:flex-none data-[size=default]:h-9";

/** A Radix Select can't have "" as a value (it means "nothing chosen"): "all categories / venues / time" use this
 *  in the dropdown, "" everywhere else (state, URL). */
const ALL = "_all";

/** Task 036: the icon of each "show" option (lucide, the same icons as the cards' buttons).
 *  Feature 002 (M14): only the icon takes a colour, the one it has in the cards (mark-buttons.tsx); the others stay
 *  grey. The `!` keeps the colour on the highlighted option too (shadcn's item turns its content accent-foreground
 *  on focus). */
const SHOW_ICONS: Record<Show, { icon: LucideIcon; className: string }> = {
  all: { icon: ListIcon, className: "text-muted-foreground" },
  new: { icon: SparklesIcon, className: "text-muted-foreground" },
  seen: { icon: EyeIcon, className: "text-muted-foreground" },
  interested: { icon: HeartIcon, className: "text-red-600!" },
  liked: { icon: ThumbsUpIcon, className: "text-blue-600!" },
  disliked: { icon: ThumbsDownIcon, className: "text-red-600!" },
};

/** One dropdown of the bar: shadcn's Select, options as { value, label, icon?, iconClassName? }. The icon sits inside
 *  the option's text, so the closed dropdown shows it too, with its colour. */
function FilterSelect({
  value,
  onChange,
  label,
  options,
  className = "",
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  options: { value: string; label: string; icon?: LucideIcon; iconClassName?: string }[];
  className?: string;
}) {
  return (
    <Select value={value === "" ? ALL : value} onValueChange={(v) => onChange(v === ALL ? "" : v)}>
      <SelectTrigger aria-label={label} className={`${field} ${className}`}>
        <SelectValue />
      </SelectTrigger>
      {/* position="popper": the list opens under the field (shadcn's default puts the chosen option over it) */}
      <SelectContent position="popper">
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value === "" ? ALL : o.value}>
            {o.icon && <o.icon aria-hidden="true" className={o.iconClassName} />}
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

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

  // one handler for the dropdowns: which value it changes, then the new value
  const onSelect = (filter: keyof FilterValues) => (value: string) => apply({ ...values, [filter]: value });

  return (
    // still a <form>: Enter in the search submits it; onSubmit applies at once instead of a page load
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        apply(values);
      }}
      className="flex flex-col gap-2"
    >
      {/* line 1: what to show (logged in: "All events", "New events"…), then category, venue, time */}
      <div className="flex flex-wrap items-center gap-2">
        {showOptions && (
          <FilterSelect
            value={values.show}
            onChange={onSelect("show")}
            label={t("filters.show")}
            options={showOptions.map((o) => ({
              value: o,
              label: t(`filters.show_${o}`),
              icon: SHOW_ICONS[o as Show].icon,
              iconClassName: SHOW_ICONS[o as Show].className,
            }))}
          />
        )}
        <FilterSelect
          value={values.category}
          onChange={onSelect("category")}
          label={t("filters.category")}
          options={[
            { value: "", label: t("filters.allCategories") },
            ...categories.map((c) => ({ value: c, label: t(`categories.${c}`) })),
          ]}
        />
        <FilterSelect
          value={values.venue}
          onChange={onSelect("venue")}
          label={t("filters.venue")}
          options={[{ value: "", label: t("filters.allVenues") }, ...venues.map((v) => ({ value: v.code, label: v.name }))]}
          className="max-w-40"
        />
        {/* task 021: all time / today (task 023) / this week / this month */}
        <FilterSelect
          value={values.when}
          onChange={onSelect("when")}
          label={t("filters.when")}
          options={[
            { value: "", label: t("filters.allTime") },
            ...whenOptions.map((w) => ({ value: w, label: t(`filters.when_${w}`) })),
          ]}
        />
      </div>
      {/* line 2: the search takes what is left, then the number of results per page and (x) reset */}
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          {/* type="text", not "search": Chrome and Safari draw their own (x) in a search input, we draw ours */}
          <Input
            ref={searchRef}
            type="text"
            inputMode="search"
            enterKeyHint="search"
            value={values.q}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t("filters.search")}
            aria-label={t("filters.search")}
            className="h-9 pr-8"
          />
          {values.q && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => {
                apply({ ...values, q: "" });
                searchRef.current?.focus();
              }}
              data-track="search-clear"
              aria-label={t("filters.clearSearch")}
              className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-full text-muted-foreground"
            >
              <XIcon />
            </Button>
          )}
        </div>
        <FilterSelect
          value={values.perPage}
          onChange={onSelect("perPage")}
          label={t("filters.perPage")}
          options={perPageOptions.map((n) => ({
            value: n,
            label: n === "all" ? t("filters.allPages") : t("filters.perPageOption", { n }),
          }))}
          className="flex-none"
        />
        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          // not apply(): one filters-reset, not one `filter` per cleared filter
          onClick={() => applyUntracked(fromProps({ perPage: DEFAULT_PER_PAGE, show: DEFAULT_SHOW }))}
          data-track="filters-reset"
          aria-label={t("filters.reset")}
          title={t("filters.reset")}
          className="rounded-full text-muted-foreground"
        >
          <XIcon className="size-5" />
        </Button>
      </div>
    </form>
  );
}
