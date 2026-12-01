# LATER: add the website default icon

> **Status: later 🔲.** The website has no icon for now: the Next.js default `favicon.ico` and the starter SVGs
> (`public/file.svg`, `globe.svg`, `window.svg`) were removed on 2026-12-01. Browsers show their generic tab icon.
> Depends on the project name (see `LATER - project name.md`): the icon is designed once the name is chosen.

## High-level overview

Give the site its own icon: browser tab (favicon), bookmarks, and the home screen icon when the site is added to a
phone. The same artwork can later serve as the mobile app icon (see `LATER - mobile app.md`).

## How it works in Next.js (App Router)

Next.js picks up icon files by **file convention**, no code needed: put them in `src/app/` and Next adds the
`<link rel="icon">` tags to every page.

| file in `src/app/`   | used for                             | size            |
|----------------------|--------------------------------------|-----------------|
| `favicon.ico`        | browser tab (old browsers)           | 32×32 (+ 16×16) |
| `icon.svg` / `icon.png` | browser tab (modern browsers)     | SVG, or 512×512 |
| `apple-icon.png`     | iOS "Add to Home Screen"             | 180×180         |

Optional: `src/app/manifest.ts` (web app manifest, name + icons for Android "install"):

```ts
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "bel-events",
    short_name: "bel-events",
    icons: [{ src: "/icon.png", sizes: "512x512", type: "image/png" }],
  };
}
```

Note: the icon files live in `src/app/` (not under `[locale]`), so they are the same for every language. The proxy
matcher (`src/proxy.ts`) already skips paths with an extension, so `/favicon.ico` is not redirected to a locale.

## Steps

- 🔲 project name chosen (`LATER - project name.md`)
- 🔲 design the icon (simple shape, readable at 16×16, works on light and dark tabs)
- 🔲 export `favicon.ico`, `icon.svg` (or `icon.png`), `apple-icon.png` into `src/app/`
- 🔲 optional: `src/app/manifest.ts`
- 🔲 check in the browser tab (dev and prod) and on a phone home screen
