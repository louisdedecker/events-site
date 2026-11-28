# 015 - ✅ - website - compact filters and info button

## Why
- The filter bar had a label above every field ("Search", "Category", …): too much vertical space.
- The ⓘ button was small to tap.
- Tapping ⓘ sometimes opened the **full detail page** instead of the overlay, and Back then **reloaded the whole list**.

## What
| before                                   | after                                                        |
|------------------------------------------|--------------------------------------------------------------|
| label "Search" above the input           | placeholder `Search`                                         |
| label "Category", first option `All`     | first option `All categories`                                |
| label "Venue", first option `All`        | first option `All venues`                                    |
| label "Language"                         | no label, options unchanged (EN / FR / NL)                   |
| label "Per page", options `100 200 All`  | `100 per page`, `200 per page`, `All pages`                  |
| "Reset" text link                        | ↺ icon (inline SVG), `title` + `aria-label` "Reset filters"  |
| ⓘ 28×28 px (`h-7 w-7`)                    | 40×40 px (`h-10 w-10`, `text-lg`)                            |
| ⓘ = `<Link>` (an `<a href>`)              | ⓘ = `<button>` + `router.push()` (`event-info-button.tsx`)   |

Without a visible `<label>`, each field gets an `aria-label` so screen readers still announce its name.

## The bug: a link tapped before hydration
The page arrives as HTML first; React then **hydrates** it (attaches the event handlers). Until that is done, a
`<Link>` is just an `<a href="/events/<id>">`, and the browser does what it always does with a link: a **full page
load**. A full load is not intercepted by the `@modal/(.)[id]` route (task 014), so you get the standalone
detail page, and Back loads `/events` again from scratch.
With ~900 events on the page, hydration takes a few seconds in dev, so this was easy to hit.

Reproduced with Playwright: click ⓘ right after the page starts loading →
URL `/events/<id>`, no `<dialog>`, only 3 `<li>` on the page (the full detail page).

## The fix: a button, not a link
```tsx
"use client";
export function EventInfoButton({ href, title }: { href: string; title: string }) {
  const router = useRouter();
  return (
    <button type="button" onClick={() => router.push(href, { scroll: false })} aria-label={`Details of ${title}`} …>
      <span aria-hidden="true">i</span>
    </button>
  );
}
```
- a `<button>` has **no default action**: before hydration there is nothing for the browser to follow
- **React 19 replays early clicks**: a click on not-yet-hydrated content is recorded and dispatched again once
  that part is hydrated, so the tap is not lost, it just opens the overlay a moment later
- `router.push()` is a client-side navigation → intercepted → overlay above the list; Back = overlay closes,
  list untouched
- `EventCard` stays a Server Component; only this small button is shipped as client JavaScript

Same test after the fix: URL `/events/<id>`, `<dialog>` open, the 891 list items still behind it.

## Trade-off
A button is not a link: no "open in new tab" / middle-click on ⓘ. The title and the thumbnail are still links
(to the venue's page), and a detail URL can still be shared from the address bar while the overlay is open.

## Files
- `src/components/event-filters.tsx`: labels → placeholders / first options / aria-labels, reset icon
- `src/components/event-info-button.tsx`: new, the ⓘ button (client)
- `src/components/event-card.tsx`: uses `EventInfoButton` instead of `<Link>`
