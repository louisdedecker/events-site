# 036 - ✅ - website - shadcn filters with icons

Status: **built ✅**

## Why
The filter bar on `/events` (`src/components/event-filters.tsx`) is built with plain HTML: an `<input>` and five
native `<select>`s. A native `<select>` can only show text in its options: no icon next to "Interested", "Seen",
"Liked artists"…, and its look is decided by the browser.

Goal: add **shadcn/ui** to the project and rebuild the filter bar with its components, with **icons wherever
possible** (e.g. a heart next to "Interested", an eye next to "Seen", thumbs next to "Liked / Disliked artists").

## What shadcn/ui is
Not a library you install as a dependency: a **CLI that copies the source code** of each component into the
project (`src/components/ui/select.tsx`, `input.tsx`, `button.tsx`…). The code is ours afterwards: we can read and
change it. Under the hood the components use **Radix UI** (accessible behaviour: keyboard, focus, screen readers)
and **Tailwind** for the styling, which this project already uses (Tailwind 4).

```bash
npx shadcn@latest init          # creates components.json, src/lib/utils.ts (the cn() helper), CSS variables
npx shadcn@latest add select input button
```
`cn()` merges Tailwind classes (`clsx` + `tailwind-merge`): `cn("h-9 px-2", big && "h-12")` → `"px-2 h-12"`.

## High-level overview
1. `shadcn init`: `components.json`, `cn()`, the theme's CSS variables in `globals.css` (light + dark), mapped to
   the colours the site already uses (white / near-black, zinc greys) so nothing else changes look
2. add the components the filter bar needs: `Select`, `Input`, `Button`
3. rebuild `EventFilters` and the top bar (`SiteHeader`: language switcher, login / profile button) with them, same
   behaviour as now: a dropdown applies at once, the search after 1 s or on Enter, the (x) buttons, the URL (`filtersHref`), the analytics events (`changedFilters`, `search-clear`,
   `filters-reset`)
4. icons in the options (decisions below)
5. tests: the logic (`filtersHref`, `changedFilters`) is unchanged; a browser check of every dropdown (mouse,
   keyboard, phone)

### Sample: a shadcn Select with icons
```tsx
<Select value={values.show} onValueChange={(show) => apply({ ...values, show })}>
  <SelectTrigger aria-label={t("filters.show")}><SelectValue /></SelectTrigger>
  <SelectContent>
    <SelectItem value="interested"><Heart /> {t("filters.show_interested")}</SelectItem>
    <SelectItem value="seen"><Eye /> {t("filters.show_seen")}</SelectItem>
  </SelectContent>
</Select>
```
A Radix `Select` can't have an empty value (`""`), which our "all categories / all venues / all time" use today:
those become a sentinel value (`"all"`) in the component, turned back into `""` for the URL.

## Decisions
1. **shadcn `Select` for every dropdown** (Louis, 2026-12-11): icons in the options need it, and every browser shows
   the same list. Accepted trade-off: on a phone a dropdown opens our list, not the phone's own picker.
2. **shadcn for every control of the top bar and the filter bar** (Louis, 2026-12-11), not only the filters: the
   language dropdown and the "Log in" / "Profile" button of the top bar, and the search, dropdowns and (x) buttons
   of the filter bar.
3. **Lucide icons everywhere** (Louis, 2026-12-11): `lucide-react`, shadcn's icon set, in the filters, and it also
   replaces the hand-drawn icons of the cards and the details (heart, eye open / closed, thumbs, ⓘ, ×, chevrons,
   YouTube's logo excepted): the same icon means the same thing everywhere, e.g. the heart next to "Interested" in
   the dropdown is the card's heart.
4. **Icons only in the "show" dropdown** (Louis, 2026-12-11), on each option: All events (list), New events
   (sparkles), Seen (eye), Interested (heart), Liked artists (thumbs up), Disliked artists (thumbs down). The other
   dropdowns (category, venue, date, per page) stay text only.
5. **Also the pagination and the card's buttons** (Louis, 2026-12-11): Previous / Next / "Mark all as seen" (its
   confirmation becomes shadcn's `AlertDialog`) and the card's ▶ Preview and Event link are shadcn `Button`s: one
   look for every button of the list page.

## How it was built

### Files
| file | what |
|---|---|
| `components.json` | shadcn's settings: style `radix-nova`, Tailwind 4, CSS variables, icons `lucide` |
| `src/components/ui/` | the shadcn components, copied by the CLI: `button`, `select`, `input`, `alert-dialog` |
| `src/lib/utils.ts` | `cn()` (re-exported from the `cn` package: shadcn's own, replaces `clsx` + `tailwind-merge`) |
| `src/app/globals.css` | shadcn's theme variables (light + dark), adapted (below) |
| `src/components/event-filters.tsx` | `Input`, `FilterSelect` (one shadcn `Select` per filter), `Button`s; icons on "show" |
| `src/components/language-switcher.tsx` | the language dropdown: a shadcn `Select` |
| `login-button.tsx`, `account-button.tsx`, `copy-button.tsx` | "Log in" / "Profile" / "Copy": outline `Button` look |
| `src/components/pagination.tsx` | Previous / Next: outline `Button` look on the `<Link>`s |
| `src/components/marks/mark-page-seen-button.tsx` | a `Button` + shadcn's `AlertDialog` (was a native `<dialog>`) |
| `src/components/artist-preview.tsx`, `event-card.tsx`, `event-modal.tsx` | ▶ Preview, Event link, the YouTube link, the × buttons |
| `mark-buttons.tsx`, `event-card-opener.tsx`, `artist-preview.tsx` | lucide icons instead of the hand-drawn SVGs (YouTube's logo kept) |

### Setup
```bash
npx shadcn@latest init -b radix -t next -p nova   # radix: Radix UI under the components; nova: lucide + Geist
npx shadcn@latest add select input alert-dialog   # button came with init
```
What the CLI changed and what was put back:
- **dark mode**: the CLI makes `dark:` depend on a `.dark` class (`@custom-variant dark (&:is(.dark *))`), which
  nothing on this site sets: dark mode would have stopped. Removed: `dark:` follows the system setting again, and
  shadcn's dark variables moved into `@media (prefers-color-scheme: dark) { :root { … } }`
- **font**: the CLI wrote `--font-sans: var(--font-sans)` (points to itself) and removed the `body` font: back to
  `var(--font-geist-sans)` and the site's Arial on `body`, so the text looks as before

### A shadcn Select can't hold ""
"All categories / venues / time" are `""` in the state and the URL. Radix uses `""` for "nothing chosen", so the
dropdown uses a sentinel and converts at the edge (`FilterSelect`):
```tsx
<Select value={value === "" ? ALL : value} onValueChange={(v) => onChange(v === ALL ? "" : v)}>
```

### `buttonVariants` + `cn()`
A link that must look like a button (`<Link>`, `<a>`) takes the button's classes: `buttonVariants({ variant })`.
Alone, those classes contain both `border-transparent` (base) and `border-border` (outline): the CSS order decided
and the outline lost its border in light mode. `cn()` (tailwind-merge) keeps the last class per property:
```tsx
className={cn(buttonVariants({ variant: "outline" }), "h-9 w-24 rounded-full")}
```
The `Button` component does this itself; the bare `buttonVariants` call doesn't.

### "Mark all as seen" with `AlertDialog`
`AlertDialogAction` closes the dialog by itself on click. To stay open while saving (and show an error),
`yes()` calls `e.preventDefault()` and closes it (`setOpen(false)`) once the Server Action has succeeded.

### Checked (2026-12-11)
Browser (dev server): every dropdown with the mouse and the keyboard (Enter, arrows), the search (Enter), (x)
reset, the language switch (`/en` → `/fr`), the "show" icons (in the list and in the closed field), the
`AlertDialog` (Escape, Yes → 25 events seen, the button inverts), the preview pop-up, phone width, dark mode.

## Analytics (Umami)
Unchanged: `filter` (data: the changed filters), `search-clear`, `filters-reset`, same names and data.

## Done when
- ✅ open questions answered and written here as decisions
- ✅ shadcn initialised (`components.json`, `cn()`, theme variables, light + dark following the system)
- ✅ the top bar, the filter bar, the pagination and the card's buttons use shadcn components, same behaviour, same
  URL, same analytics events
- ✅ icons on the "show" dropdown's options
- ✅ the cards' and details' hand-drawn icons replaced by lucide
- ✅ checked in the browser: mouse, keyboard, phone, dark mode
- ✅ `website-specs.md` updated
