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
// Feature 002 task 7: on a phone (below 640 px) the bar is one line, the search and a "Filters · N" button; the
// dropdowns and the reset move into the Filters panel (shadcn's Sheet, full screen from the bottom). The panel uses
// the same FilterSelect dropdowns and the same apply(): each one applies at once, the list behind it updates.
// 2026-12-15 (phone feedback): in the panel the "show" options are a row of buttons at the top instead of a dropdown,
// and the dropdowns, their options and icons are taller (`large`: 44px, the size of a finger).
// 2026-12-16 (phone feedback): the panel is titled "Filter events", the "show" buttons are two rows of three tiles
// (All · New · Seen, then Interested · Liked · Disliked; phone feedback 5: icon then a short label, 44px), then venue, category, time, results per page; "Show results"
// is as tall as the filters. The search's placeholder says what it looks in (artist, venue, city, tag).
// 2026-12-16 (phone feedback 3): a tag filter (?tag=Pop), a dropdown in the bar and in the panel.
// Feature 004 (M19): the order, "For you" or "By date", logged-in users only: a dropdown left of the results per page in
// the bar, two buttons in the panel.
import {
  ArrowUpDownIcon,
  EyeIcon,
  HeartIcon,
  ListIcon,
  TagIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useEffect, useRef, useState } from "react";
import { useCloseOnBack } from "@/components/use-close-on-back";
import { track } from "@/lib/analytics";
import { activeFilterCount } from "@/lib/events/active-filter-count";
import { changedFilters } from "@/lib/events/changed-filters";
import { filtersHref, type FilterValues } from "@/lib/events/filters-href";
import { DEFAULT_PER_PAGE } from "@/lib/events/per-page";
import { DEFAULT_SHOW, type Show } from "@/lib/marks/filter-by-show";
import { DEFAULT_SORT } from "@/lib/marks/sort-events";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetClose, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";

interface Props {
  venues: { code: string; name: string }[];
  categories: readonly string[];
  /** the tags of the list's events, most used first (lib/events/tags.ts) */
  tags: readonly string[];
  /** how many events the current filters give: the panel's "Show 85 results" */
  total: number;
  whenOptions: readonly string[];
  perPageOptions: readonly string[];
  /** null for logged-out visitors: no "show" dropdown */
  showOptions: readonly string[] | null;
  /** null for logged-out visitors: no "Sort", the list is by date */
  sortOptions: readonly string[] | null;
  current: {
    category?: string;
    venue?: string;
    q?: string;
    when?: string;
    perPage: string;
    show: string;
    sort: string;
    tag?: string;
  };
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
  large = false,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  options: { value: string; label: string; icon?: LucideIcon; iconClassName?: string }[];
  className?: string;
  /** the phone's panel: 44px field and options, 20px icons, 16px text */
  large?: boolean;
}) {
  return (
    <Select value={value === "" ? ALL : value} onValueChange={(v) => onChange(v === ALL ? "" : v)}>
      {/* cn() (tailwind-merge): large's h-11 replaces the field's h-9 instead of both being in the class list */}
      <SelectTrigger aria-label={label} className={cn(field, large && "text-base data-[size=default]:h-11", className)}>
        <SelectValue />
      </SelectTrigger>
      {/* position="popper": the list opens under the field (shadcn's default puts the chosen option over it) */}
      <SelectContent position="popper">
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value === "" ? ALL : o.value} className={cn(large && "min-h-11 gap-2.5 text-base")}>
            {o.icon && <o.icon aria-hidden="true" className={cn(large && "size-5", o.iconClassName)} />}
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
    sort: current.sort,
    tag: current.tag ?? "",
  };
}

export function EventFilters({ venues, categories, tags, total, whenOptions, perPageOptions, showOptions, sortOptions, current }: Props) {
  const t = useTranslations();
  const router = useRouter();
  const [values, setValues] = useState(() => fromProps(current));
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // the filters last applied: what the next change is compared with, for the statistics (task 034). Not `current`: it
  // only follows when the new list arrives, so a second quick change would send the first one again
  const applied = useRef(fromProps(current));
  const searchRef = useRef<HTMLInputElement>(null);
  // the phone's Filters panel (task 7)
  const [panelOpen, setPanelOpen] = useState(false);

  // The URL can also change without this bar (browser Back / Forward): show what the page is really filtered on.
  // Not while you are typing in the search, so a list that arrives late never overwrites what you just typed.
  const key = JSON.stringify(current);
  useEffect(() => {
    const next = fromProps(JSON.parse(key));
    applied.current = next;
    setValues((v) => (document.activeElement === searchRef.current ? { ...next, q: v.q } : next));
  }, [key]);

  useEffect(() => () => clearTimeout(timer.current), []); // no pending search after leaving the page

  // The panel's Back gesture: one history step while it is open, Back closes it (no analytics event). `key` = the
  // list's URL: a filter changed in the panel replaces the step with the new list (see applyUntracked), then a new
  // step is added on top, so Back closes the panel and stays on the filtered list.
  useCloseOnBack(panelOpen, () => setPanelOpen(false), key);

  function apply(next: FilterValues) {
    for (const { name, data } of changedFilters(applied.current, next)) track(name, data);
    applyUntracked(next);
  }

  function applyUntracked(next: FilterValues) {
    clearTimeout(timer.current); // a dropdown change or Enter also applies the search: cancel the pending one
    applied.current = next;
    setValues(next);
    // scroll: false → stay at the filter bar; the list under it changes. Panel open: replace, not push, see
    // useCloseOnBack above (the panel's history step becomes the new list's entry)
    (panelOpen ? router.replace : router.push)(filtersHref(next), { scroll: false });
  }

  function onSearchChange(q: string) {
    const next = { ...values, q };
    setValues(next);
    clearTimeout(timer.current); // every key press restarts the 1 second wait
    timer.current = setTimeout(() => apply(next), SEARCH_DELAY_MS);
  }

  // one handler for the dropdowns: which value it changes, then the new value
  const onSelect = (filter: keyof FilterValues) => (value: string) => apply({ ...values, [filter]: value });

  // M16: "Filters · N". Logged out there is no "show" dropdown, so a ?show= in the URL doesn't count
  const active = activeFilterCount(showOptions ? values : { ...values, show: DEFAULT_SHOW });

  // not apply(): one filters-reset, not one `filter` per cleared filter
  const reset = () => applyUntracked(fromProps({ perPage: DEFAULT_PER_PAGE, show: DEFAULT_SHOW, sort: DEFAULT_SORT }));

  // The dropdowns, in the bar (from 640 px) and in the panel (`inPanel`: one under the other, full width)
  const width = (inPanel: boolean, barClass = "") => (inPanel ? "w-full" : barClass);
  // "show": a dropdown in the bar only; the panel has its row of buttons (showButtons below)
  const showSelect = () =>
    showOptions && (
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
    );
  // the panel's "show" row: one button per option, the chosen one filled (aria-pressed). Same onSelect("show") as the
  // dropdown, so the same `filter` analytics event
  const showButtons = () =>
    showOptions && (
      // 3 per row, the icon left of a short label ("All", "New"…: filters.showShort_*; the dropdown keeps "All
      // events"…), 44px tall like the other filters (2026-12-16, phone feedback 5)
      <div role="group" aria-label={t("filters.show")} className="grid grid-cols-3 gap-2">
        {showOptions.map((o) => {
          const { icon: Icon, className } = SHOW_ICONS[o as Show];
          const on = values.show === o;
          return (
            <Button
              key={o}
              type="button"
              variant={on ? "secondary" : "outline"}
              aria-pressed={on}
              onClick={() => onSelect("show")(o)}
              className={cn(
                "h-11 justify-start gap-1 px-1.5 text-sm",
                on && "ring-2 ring-primary",
              )}
            >
              <Icon aria-hidden="true" className={cn("size-[18px] shrink-0", className)} />
              <span className="truncate">{t(`filters.showShort_${o}`)}</span>
            </Button>
          );
        })}
      </div>
    );
  // the order (feature 004): a dropdown in the bar (its icon tells it from the filters), two buttons in the panel
  const sortSelect = () =>
    sortOptions && (
      <FilterSelect
        value={values.sort}
        onChange={onSelect("sort")}
        label={t("filters.sort")}
        options={sortOptions.map((o) => ({
          value: o,
          label: t(`filters.sort_${o}`),
          icon: ArrowUpDownIcon,
          iconClassName: "text-muted-foreground",
        }))}
        className="flex-none max-sm:hidden"
      />
    );
  const sortButtons = () =>
    sortOptions && (
      <div role="group" aria-label={t("filters.sort")} className="flex items-center gap-2">
        <span aria-hidden="true" className="flex items-center gap-1.5 pr-1 text-sm text-muted-foreground">
          <ArrowUpDownIcon className="size-[18px]" />
          {t("filters.sort")}
        </span>
        {sortOptions.map((o) => {
          const on = values.sort === o;
          return (
            <Button
              key={o}
              type="button"
              variant={on ? "secondary" : "outline"}
              aria-pressed={on}
              onClick={() => onSelect("sort")(o)}
              className={cn("h-11 min-w-0 flex-1 px-1.5 text-sm", on && "ring-2 ring-primary")}
            >
              <span className="truncate">{t(`filters.sort_${o}`)}</span>
            </Button>
          );
        })}
      </div>
    );
  const categorySelect = (inPanel: boolean) => (
    <FilterSelect
      value={values.category}
      onChange={onSelect("category")}
      label={t("filters.category")}
      options={[
        { value: "", label: t("filters.allCategories") },
        ...categories.map((c) => ({ value: c, label: t(`categories.${c}`) })),
      ]}
      large={inPanel}
        className={width(inPanel)}
    />
  );
  const venueSelect = (inPanel: boolean) => (
    <FilterSelect
      value={values.venue}
      onChange={onSelect("venue")}
      label={t("filters.venue")}
      options={[{ value: "", label: t("filters.allVenues") }, ...venues.map((v) => ({ value: v.code, label: v.name }))]}
      large={inPanel}
        className={width(inPanel, "max-w-40")}
    />
  );
  // task 021: all time / today (task 023) / this week / this month
  const whenSelect = (inPanel: boolean) => (
    <FilterSelect
      value={values.when}
      onChange={onSelect("when")}
      label={t("filters.when")}
      options={[
        { value: "", label: t("filters.allTime") },
        ...whenOptions.map((w) => ({ value: w, label: t(`filters.when_${w}`) })),
      ]}
      large={inPanel}
        className={width(inPanel)}
    />
  );
  // the tag filter (2026-12-16): a dropdown, like the others (one tag at a time); none when the events have no tags
  const tagSelect = (inPanel: boolean) =>
    tags.length > 0 && (
      <FilterSelect
        value={values.tag}
        onChange={onSelect("tag")}
        label={t("filters.tag")}
        options={[
          { value: "", label: t("filters.allTags") },
          ...tags.map((tag) => ({ value: tag, label: tag, icon: TagIcon, iconClassName: "text-muted-foreground" })),
        ]}
        large={inPanel}
        className={width(inPanel, "max-w-40")}
      />
    );
  const perPageSelect = (inPanel: boolean) => (
    <FilterSelect
      value={values.perPage}
      onChange={onSelect("perPage")}
      label={t("filters.perPage")}
      options={perPageOptions.map((n) => ({
        value: n,
        label: n === "all" ? t("filters.allPages") : t("filters.perPageOption", { n }),
      }))}
      large={inPanel}
        className={width(inPanel, "flex-none max-sm:hidden")}
    />
  );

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
      {/* line 1 (from 640 px; on a phone these are in the Filters panel): what to show (logged in: "All events",
          "New events"…), then venue, category, time, tag (same order as the panel) */}
      <div className="flex flex-wrap items-center gap-2 max-sm:hidden">
        {showSelect()}
        {venueSelect(false)}
        {categorySelect(false)}
        {whenSelect(false)}
        {tagSelect(false)}
      </div>
      {/* line 2: the search takes what is left, then the order (logged in), the number of results per page and (x) reset; on a phone the
          search, then the "Filters · N" button */}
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
            placeholder={t("filters.searchPlaceholder")}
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
        {sortSelect()}
        {perPageSelect(false)}
        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          onClick={reset}
          data-track="filters-reset"
          aria-label={t("filters.reset")}
          title={t("filters.reset")}
          className="rounded-full text-muted-foreground max-sm:hidden"
        >
          <XIcon className="size-5" />
        </Button>
        {/* phone only: opens the Filters panel; "Filters · 2" when 2 filters narrow the list (M15, M16) */}
        <Button
          type="button"
          variant="outline"
          onClick={() => setPanelOpen(true)}
          data-track="filters-open"
          data-track-active={active}
          aria-label={t("filters.openFilters", { count: active })}
          className="h-9 sm:hidden"
        >
          <SlidersHorizontalIcon aria-hidden="true" />
          {t("filters.filters")}
          {active > 0 && ` · ${active}`}
        </Button>
      </div>
      {/* The Filters panel (phone, M17–M19): full screen from the bottom. Each dropdown applies at once; "Show results"
          and × only close it. Rendered on every size but only opened by the phone's button. */}
      <Sheet open={panelOpen} onOpenChange={setPanelOpen}>
        <SheetContent side="bottom" showCloseButton={false} aria-describedby={undefined} className="gap-0 data-[side=bottom]:h-dvh">
          <SheetHeader className="flex-row items-center justify-between border-b">
            <SheetTitle>{t("filters.panelTitle")}</SheetTitle>
            <SheetClose asChild>
              <Button variant="ghost" size="icon-sm" data-track="filters-close" aria-label={t("filters.closeFilters")}>
                <XIcon />
              </Button>
            </SheetClose>
          </SheetHeader>
          <div className="flex flex-col gap-3 overflow-y-auto p-4">
            {showButtons()}
            {sortButtons()}
            {venueSelect(true)}
            {categorySelect(true)}
            {whenSelect(true)}
            {tagSelect(true)}
            {perPageSelect(true)}
            <Button
              type="button"
              variant="outline"
              onClick={reset}
              data-track="filters-reset"
              className="h-11 self-start text-base text-muted-foreground"
            >
              <XIcon aria-hidden="true" className="size-5" />
              {t("filters.reset")}
            </Button>
          </div>
          <SheetFooter className="border-t">
            <SheetClose asChild>
              <Button data-track="filters-show-results" className="h-11 text-base">
                {t("filters.showResults", { count: total })}
              </Button>
            </SheetClose>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </form>
  );
}
