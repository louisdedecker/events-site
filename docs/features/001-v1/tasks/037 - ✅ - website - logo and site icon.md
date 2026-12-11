# 037 - ✅ - website - logo and site icon

> **Status: built ✅** (2026-12-11). The site has its logo: the teal ticket (`docs/design/ticket-logo-teal.svg`),
> chosen before the project name (`project name.md`), and its brand colour **#0E7C78**.

## High-level overview

- the **tab icon** (favicon) and the iPhone / iPad home-screen icon are the ticket logo
- the **top bar** shows the logo left of the site's title, both in one link to the list
- **#0E7C78** (the logo's teal) is the brand colour from now on: shadcn's `--primary`, used by default Buttons
  (the card's ▶ Preview, the "Yes" of "Mark all as seen") and the focus rings. Red stays for the "interested" heart
  and the thumbs down (what they mean, not the brand)

## Decisions

1. the logo: `docs/design/ticket-logo-teal.svg` (the source, as designed), copied without its embedded metadata
   (the C2PA block, ~14 kB) into `public/`
2. brand colour #0E7C78, in light and dark mode (white text on it)
3. ▶ Preview in the brand colour (was red, a leftover of the old YouTube "Play" button)

## Files

| file | what |
|---|---|
| `public/logo.svg` | the ticket, its own (wide) box: the top bar |
| `public/icon.svg` | the same ticket in a square box: the tab icon (modern browsers draw SVG icons) |
| `public/apple-icon.png` | 180 × 180, white background: "Add to Home Screen" on iOS (it wants a PNG) |
| `src/app/[locale]/layout.tsx` | `metadata.icons` points to them (same for every language) |
| `src/components/site-title.tsx` | `<Image src="/logo.svg">` left of the title |
| `src/app/globals.css` | `--primary`, `--primary-foreground`, `--ring` (light + dark) |

The icons are in `public/`, not Next's file convention (`src/app/icon.svg`): the files are plain copies served
as-is, and `public/logo.svg` and `public/icon.svg` sit next to each other. The proxy (`src/proxy.ts`) skips paths
with an extension, so `/icon.svg` is not redirected to a language.

```tsx
// layout.tsx: Next adds <link rel="icon"> and <link rel="apple-touch-icon"> to every page
export async function generateMetadata(): Promise<Metadata> {
  return {
    icons: { icon: { url: "/icon.svg", type: "image/svg+xml" }, apple: "/apple-icon.png" },
    // …
  };
}
```

```tsx
// site-title.tsx: alt="": the title next to the logo already names the link
<Image src="/logo.svg" alt="" width={44} height={32} priority className="h-8 w-auto shrink-0" />
```

Making the PNG: the square SVG drawn in a 180 × 180 page by the test browser (Playwright) and screenshotted.

A new colour in `globals.css` may need a restart of the dev server (`npm run dev`): it kept serving the old CSS.

## Analytics

No new element: the logo is inside the existing title link (`home`).

## Done when

- ✅ tab icon and home-screen icon (checked: `<link rel="icon" href="/icon.svg">`, `apple-touch-icon`, all 200)
- ✅ logo left of the title in the top bar (desktop, phone, dark mode)
- ✅ brand colour #0E7C78 on the primary buttons

Not in this task: `src/app/manifest.ts` (Android "install"), once the project name is chosen.
