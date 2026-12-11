# Task 019: website - layout, footer and multilingual EN/FR/NL

Implements the "Core features" of `docs/features/001-v1/specs/website-specs.md`:

| Spec item | Status |
|---|---|
| responsive: centred content, full width on a phone | done ✅ |
| top bar: title on the left, a container on the right | done ✅ |
| footer: last refresh timestamp | done ✅ |
| footer: Created by Louis de Decker · supertoaster.be · version from `package.json` | done ✅ |
| multilingual EN/FR/NL, default = browser language | done ✅ |
| language button in the top bar's right container | done ✅ |
| i18n library, strings in translation files | done ✅ (next-intl, `translations/*.json`) |
| authentication button in the top bar | not in this task (task 013) |

## 1. High-level overview

1. **The language goes into the URL**: `/en/events`, `/fr/events`, `/nl/events/<id>`. All website routes move from
   `src/app/events/…` to `src/app/[locale]/events/…`. The API (`src/app/api/…`) does not move.
2. **A proxy** (`src/proxy.ts`, Next 16's new name for middleware) sends a URL without a language to the right one:
   `/events?q=jazz` → `/fr/events?q=jazz` for a French browser.
3. **next-intl** reads the language from the URL and gives every component its strings, from
   `translations/en.json`, `translations/fr.json`, `translations/nl.json`.
4. **One language for everything**: the language button sets the interface language *and* the language of the event
   texts. The filter bar's own EN/FR/NL dropdown is gone.
5. **Root layout** (`src/app/[locale]/layout.tsx`) gets a top bar (`SiteHeader`) and a footer (`SiteFooter`)
   around every page, all in the same centred column.

## 2. Decisions

| # | Decision | Why |
|---|---|---|
| 1 | Library: **next-intl** (v4) | The spec says "n18n": read as next-intl, the most used i18n library for the App Router. It supports Server Components, ICU plurals (`{count, plural, one {…} other {…}}`) and has a proxy for browser-language detection. |
| 2 | Language **in the URL** (`/fr/…`), not only in a cookie | A page is cached and shared per URL. With a cookie only, `/events` would show a different language to each visitor: Next could not keep a static shell, and a shared link would open in the receiver's language instead of the sender's. |
| 3 | Default = **browser language**, then English | The proxy reads the `Accept-Language` header (and the `NEXT_LOCALE` cookie once the user picked a language). |
| 4 | **Site language = event language** | Before, the filter bar had a language dropdown for the event texts. Having both (French buttons, Dutch descriptions) was confusing, so the button in the top bar now does both. `GET /api/events?language=` is unchanged. |
| 5 | Version from `package.json` | `package.json` says `0.1.0` today, so the footer shows `v0.1.0`. The spec's `v1.4.0` is an example. To change it, run `npm version minor` (or edit the file). |
| 6 | Last refresh = `max(scrape_files.imported_at)` | That column is set by every `POST /api/events/fetch` (task 005): it's exactly "when the data was last imported". Shown in Brussels time. |

## 3. How it's built

### 3.1 Files

```
translations/en.json, fr.json, nl.json   the strings, one file per language (same keys, checked by a test)
src/i18n/routing.ts                  the 3 languages + default
src/i18n/request.ts                  next-intl's config per request: language, strings, time zone
src/i18n/navigation.ts               Link / useRouter that add the language in front of a path
src/proxy.ts                         /events → /fr/events (browser language)
src/app/[locale]/layout.tsx          root layout: <html lang>, top bar, footer, NextIntlClientProvider
src/app/[locale]/page.tsx            /fr → /fr/events
src/app/[locale]/events/…            the pages from before, moved (list, detail page, overlay)
src/components/site-header.tsx       top bar
src/components/language-switcher.tsx EN/FR/NL dropdown (Client Component)
src/components/site-footer.tsx       footer + last refresh
src/lib/import/last-import.ts        select max(imported_at) from scrape_files
src/lib/version.ts                   version from package.json
```

### 3.2 Routing: the `[locale]` folder

A folder in square brackets is a *dynamic segment*: `src/app/[locale]/events/page.tsx` answers `/en/events`,
`/fr/events`, … and receives `params.locale`. Because the root layout itself is inside `[locale]`, `locale` is a
**root param** (new in Next 16): any Server Component can read it with `import { locale } from "next/root-params"`,
without passing it down as a prop.

With Cache Components, a root param needs `generateStaticParams`, so Next builds one static shell per language:

```tsx
// src/app/[locale]/layout.tsx
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale })); // [{locale:"en"}, {locale:"fr"}, {locale:"nl"}]
}
```

The build output shows it: `/en/events`, `/fr/events`, `/nl/events` are each "◐ Partial Prerender".

### 3.3 Which language? The proxy

```ts
// src/proxy.ts
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

export default createMiddleware(routing);
export const config = { matcher: "/((?!api|_next|_vercel|.*\\..*).*)" }; // not the API, not files
```

Checked with curl:

```
GET /                  Accept-Language: fr-BE  → 307 /fr
GET /events?q=jazz     Accept-Language: nl-BE  → 307 /nl/events?q=jazz
GET /events            Accept-Language: de     → 307 /en/events   (not one of ours → English)
GET /api/events?language=fr                    → 200              (API untouched)
```

### 3.4 Strings: `useTranslations` / `getTranslations`

`src/i18n/request.ts` tells next-intl the language and loads only that language's file:

```ts
import { locale as rootLocale } from "next/root-params";

export default getRequestConfig(async () => {
  const requested = await rootLocale();
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  return { locale, messages: (await import(`../../translations/${locale}.json`)).default, timeZone: "Europe/Brussels" };
});
```

Reading the root param here (instead of next-intl's default, a request header) keeps the pages static.

In components:

```tsx
// a Server Component that is not async, or a Client Component
const t = useTranslations("events");
t("title");                 // "Events" / "Événements" / "Evenementen"
t("count", { total: 888 }); // "888 events": {total, plural, one {# event} other {# events}}

// an async Server Component (or generateMetadata)
const t = await getTranslations("footer");
```

Client Components (filters, language button, overlay, error page) get the strings from
`<NextIntlClientProvider>` in the root layout.

### 3.5 Links keep the language

`src/i18n/navigation.ts` gives `Link` and `useRouter` versions that add the current language:

```tsx
import { Link, useRouter } from "@/i18n/navigation";
<Link href="/events">…</Link>         // renders <a href="/fr/events">
router.push("/events?q=jazz");        // goes to /fr/events?q=jazz
```

So `filtersHref()` and `eventDetailHref()` still return `/events…` paths. They no longer carry `?language=`.

### 3.6 Language button

`router.replace(samePath, { locale: "nl" })` switches the language and keeps the page and filters
(`/fr/events?q=jazz` → `/nl/events?q=jazz`). It reads `window.location` when you change the value, instead of
`usePathname()` / `useSearchParams()`, so the top bar stays in the static shell.

### 3.7 Footer: last refresh

```tsx
async function LastRefresh() {
  await connection(); // "needs the live request": otherwise the build would freeze the date into the page
  const [t, format, at] = await Promise.all([getTranslations("footer"), getFormatter(), getLastImport()]);
  if (!at) return <p>{t("noRefresh")}</p>;
  return <p>{t("lastRefresh", { date: format.dateTime(at, { dateStyle: "long", timeStyle: "short" }) })}</p>;
}
```

It sits inside `<Suspense>`: the rest of the footer is static, and this one line streams in. The result looks like
"Événements mis à jour le 29 novembre 2026 à 00:07" or "Evenementen bijgewerkt op 29 november 2026 om 00:07".

### 3.8 Responsive

The header, the pages and the footer share one column: `mx-auto w-full max-w-3xl px-4 sm:px-6`. It is centred and
at most 48 rem wide. On a phone it takes the full width with a 1 rem margin. The footer has `mt-auto` (the body is
a flex column), so it stays at the bottom of short pages.

### 3.9 Tests

- `src/i18n/messages.test.ts`: `fr.json` and `nl.json` have exactly the keys of `en.json` (a missing key would
  show `details.rows.director` instead of a label), and every event category has a label.
- `src/components/language-switcher.test.ts`: `withoutLocale("/fr/events", "?q=x")` → `/events?q=x`.
- `event-details.test.ts`: the helpers now get a translate function `t`. The test builds one from the real
  `en.json` with `createTranslator()`.
- `vitest.config.mts`: `server.deps.inline: ["next-intl"]`. next-intl imports `next/navigation` without `.js`,
  which Node's ESM loader can't resolve, so Vite loads it instead.

Result: typecheck ✅ · lint ✅ · 90 tests ✅ · `npm run build` ✅ · checked against `next start` with curl ✅.
The language dropdown and the overlay under `/fr/…` were checked in a real browser ✅ (2026-12-01).
