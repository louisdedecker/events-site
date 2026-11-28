# 020 - ✅ - website - detail header order and clickable image

## Why
In the detail overlay (task 014), the category sat **above** the title and the location had its own line.
Wanted order:
1. title
2. date
3. type – location

And tapping the big image should open the event's page on the source site.

## What changed (`src/components/event-details.tsx`)

### Header order
```tsx
<header>
  <h2 className="text-xl font-semibold">{event.title}</h2>
  <p className="font-medium">{headerDate(event.sessions, language, t)}</p>
  <p className="text-sm text-zinc-500">
    <span className="capitalize">{tc(event.category)}</span>
    {" – "}
    {[venue, address, city].filter(Boolean).join(", ")}
  </p>
  {event.subtitle && <p className="mt-1">{event.subtitle}</p>}
</header>
```
- Result: `Axelle Red` / `Saturday, 28 November 2026` / `Concert – OM, Liège`.
- `capitalize` is on a `<span>` now, so only the category gets a capital, not the venue/address.
- The subtitle (not in the wanted list) moved under the three lines.

### Clickable image
```tsx
<a href={event.url} target="_blank" rel="noopener noreferrer" aria-label={t("viewOn", { venue })}>
  <img src={image} alt="" … className="… hover:opacity-90" />
</a>
```
- Same link as the "View on …" link at the bottom (that one stays).
- `rel="noopener noreferrer"`: the new tab can't reach back to our page through `window.opener`.
- The image has `alt=""` (it's decorative), so the link has no text of its own: `aria-label` gives screen readers
  a name for it ("View on the OM website ↗"), reusing the existing translation, so no new strings in `translations/*.json`.
- The `eslint-disable` comment for `<img>` is now inside JSX, so it's written as `{/* … */}`.

## Checks
- `tsc --noEmit`, `eslint`, `vitest` (13 tests) pass ✅
- `/en/events/<id>` renders the new header and the image wrapped in the link ✅
