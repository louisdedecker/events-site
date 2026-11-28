# 00018 - website - detail overlay: close button, scroll lock and date

## Why
Three issues with the detail overlay (task 00014):
1. The **×** close button covered the top-right corner of the event image.
2. Scrolling the details **also scrolled the list behind** the overlay.
3. The date was only at the bottom ("Date" section): it should be **under the title**.

## 1. The × gets its own row (`src/components/event-modal.tsx`)
Before, the button was `absolute top-3 right-3` on top of the content, so it covered the image. Now it sits in a
row of its own, **above** the content:
```tsx
<div className="sticky top-0 z-10 flex justify-end bg-background px-3 pt-3 pb-2">
  <button …>×</button>
</div>
<div className="px-5 pb-5">{children}</div>
```
- `sticky top-0`: the `<dialog>` is the element that scrolls (it has `max-h-…` and the browser's default
  `overflow: auto`). A sticky child stays at its top while the content scrolls under it, so × is always reachable.
- `bg-background`: the content scrolling under the row doesn't show through it.
- The `pr-8` on the details' `<header>` (it kept the title clear of the old floating button) is gone.

## 2. The list no longer scrolls behind the overlay
**Scroll chaining**: when an element that scrolls reaches its end (or can't scroll), the browser passes the rest
of the scroll to the next scrollable ancestor, here the page. That's the "bg page scrolls too". It's most visible on a
phone. Two fixes, both in CSS:

```tsx
// event-modal.tsx: the dialog keeps its scroll to itself
className="… overscroll-contain …"         // Tailwind → overscroll-behavior: contain
```
```css
/* globals.css: the page can't scroll at all while a dialog is open */
html:has(dialog[open]) {
  overflow: hidden;
}
```
- `:has()` is a CSS "parent selector": it matches `<html>` *if it contains* an open `<dialog>`. No JavaScript is
  needed to add and remove a class on `<body>`; it follows the dialog's state by itself.
- `overflow: hidden` keeps the list's scroll position. When the dialog closes, the rule stops matching and the
  list is still where you left it.
- `overscroll-contain` alone isn't enough: it does nothing when the dialog content is too short to scroll.
  The `html` rule covers that case.

Note: the dev server needed a few seconds to serve the new `globals.css`. A first check right after the edit saw the
old file, and the rule looked like it was being dropped.

## 3. Date under the title (`src/components/event-details.tsx`)
A new function `headerDate(sessions, language)`, shown right below the `<h2>`:

| sessions                 | shown                                          |
|--------------------------|------------------------------------------------|
| 1                        | `Saturday, 28 November 2026 · 20:00`           |
| several, different days  | `28 November – 3 December 2026 · 3 dates`      |
| several, same day        | `Saturday, 28 November 2026 · 2 dates`         |

```ts
const days = sessions.map((s) => s.date).sort();       // "YYYY-MM-DD" strings sort like dates
…
const range = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
return `${range.formatRange(utcNoon(first), utcNoon(last))} · ${count}`;
```
`Intl.DateTimeFormat.formatRange()` writes a date range the way the language does it, and doesn't repeat the
shared parts: `28 November – 3 December 2026`, not `28 November 2026 – 3 December 2026`. It puts **thin spaces**
(U+2009) around the "–", so the test compares with `.replace(/\s/g, " ")`.

The "Date" section at the bottom stays: it has the per-session details (doors, room, prices, tickets).

## Verified
- Tests written first (`event-details.test.ts`, `headerDate`, 3 cases). They failed, then passed. 84/84 tests,
  `tsc` and `eslint` pass.
- Playwright at phone size (390×700) on `http://10.0.0.31:3000`: the × row ends at 60 px and the image starts at 68 px.
  The page `scrollY` stays at 800 while the wheel scrolls the dialog, and `html` has `overflow: hidden`. After
  closing, the list is still at 800. The date shows under the title.
