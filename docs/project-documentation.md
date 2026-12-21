# Project documentation

The main tech stack of **bel-events** and how each part is used in this project, **as it is now**.
Exact versions: `package.json`. What each part must do: `features/*/specs.md` (before the feature folders:
`features/001-v1/specs/`). Why it was built that way: `features/*/tasks.md` and `features/001-v1/tasks/`.

Keep it up to date: a task that adds or removes a library, a folder or a command, or changes how a part works, updates
this file in the same task.

## Overview

One Next.js app serves the website, the REST API and the MCP server. All three read the same PostgreSQL database
through the same functions in `src/lib`; they never call each other over HTTP.

```
n8n scrapers ──write──▶ /data/shared/scraped-events-<lang>-<venue>.json
     │                              │
     └─ POST /api/events/fetch ─────┤ (end of the scrape run)
                                    ▼
                      import (src/lib/import) ──▶ PostgreSQL
                                                      │
                                            src/lib/events, src/lib/venues
                                  ┌───────────────────┼───────────────────┐
                                  ▼                   ▼                   ▼
                         website /<lang>/events   GET /api/events    MCP /api/mcp
```

The import is the only code that reads the JSON files. Everything else reads PostgreSQL.

## Tech stack

| Part | Technology | Used for |
|---|---|---|
| Framework | Next.js 16 (App Router), React 19 | website, API and MCP server in one app |
| Language | TypeScript 5 (strict) on Node.js 22 | all the app code |
| Styling | Tailwind CSS 4 | classes in the components |
| Languages EN / FR / NL | next-intl 4 | URLs, strings and dates per language |
| Database | PostgreSQL 18 | events, users, marks, feedback messages |
| Database access | Drizzle ORM + `pg` | queries, schema, migrations |
| Login | Better Auth | magic link by e-mail, sessions |
| OAuth server for AI apps | Better Auth plugins: `@better-auth/mcp`, `@better-auth/cimd`, `jwt` | lets an AI app act for a user on `/api/mcp` |
| Mail | Nodemailer | sends the login mail over SMTP |
| MCP server | mcp-handler 2, MCP Apps (`ext-apps` 2) | lets AI clients search the events |
| Validation | Zod 4 | MCP tool arguments, Server Action arguments |
| Tests | Vitest 5 | unit tests and tests against a real database |
| Lint | ESLint 9 (`eslint-config-next`) | code checks |
| Hosting | Coolify, Docker, GitHub | build and run in production |
| Visitor statistics | Umami (self-hosted on Coolify) | page views, clicks, filters, searches |
| Scraping | n8n (separate project) | writes the JSON files, then starts the import |
| Mobile app (later) | React Native / Expo | not built yet, see `features/001-v1/specs/mobile-app-specs.md` |

## How each part is used

### Next.js and React
- `src/app/[locale]/` = website pages, `src/app/api/` = API routes (Route Handlers)
- components are Server Components by default; only the interactive ones (filters, buttons, overlay…) start with
  `"use client"`
- **the event card, look and actions** (feature 005): the look is in `src/components/event-cell/`, the actions around it
  - look, shared by the site and the chat's event cards: the cell and its boxes (`event-cell.tsx`), the seen corner,
    heart and thumbs (`mark-looks.tsx`), ▶ Preview, a tag, the songs (`songs.tsx`), the bar with ‹ › (`step-bar.tsx`),
    the swipe (`use-swipe.ts`).
    They get their state, what a tap does and any `data-track` attributes from the caller
  - they take a small `CellEvent` (first date, price, sold out, main artist…), made from an event by `toCellEvent`
    (`src/lib/events/cell-event.ts`), and their texts from `translations/*.json` with `useTranslations`: outside
    Next.js, put a `NextIntlClientProvider` around them
  - actions, the site's own: `event-card.tsx`, `event-card-opener.tsx`, `artist-preview.tsx`, `marks/mark-buttons.tsx`
    (Server Actions, links, login, analytics)
  - `event-cell/bundle.test.ts` bundles each shared part with esbuild and fails when one needs Next.js or other
    site-only code
- **Server Actions** (`src/app/[locale]/events/actions.ts`, `login/verify/actions.ts`, `feedback/actions.ts`,
  `profile/actions.ts`, `admin/actions.ts`): the browser calls a server function directly, for the seen / interested / like buttons, the
  login, the feedback form, the profile's artist lists and connected AI apps, and the admin part. Each marks action checks the session itself, each admin message
  action the admin cookie
- **feedback page** `/<locale>/feedback` (feature 003, footer link and title "Suggest something", feature 008): a form
  open to everyone, "Suggest:" with three choice buttons (a venue, a bug fix, something else) whose fields follow the
  choice; its Server Action reads the request (IP, session, user agent) and hands the rest to
  `src/lib/feedback/send.ts` (hidden "honeypot" field, 5 messages per 10 minutes per IP, checks, then the
  `feedback_messages` table)
- **admin part** `/<locale>/admin` (feature 003, English only, `noindex`, no analytics events, no link to it): the
  owner reads the feedback messages there
  - opened with one password, `ADMIN_PASSWORD` (no account, independent from the visitors' login); not set or empty
    → every `/admin…` URL is a 404, answered by `src/proxy.ts` (a page that has started streaming can't change its
    status any more)
  - the password form's Server Action (`adminLogin`) allows 5 tries per minute per IP, then sets the cookie
    `admin_session` = `<expiry>.<signature>`: the signature is an HMAC-SHA256 of the expiry with a key made from
    `ADMIN_PASSWORD` + `BETTER_AUTH_SECRET`. It can't be forged, it stops working after 7 days, and changing the
    password invalidates every cookie. httpOnly, `sameSite=lax`, `secure` in production, no session table
  - the logic is in `src/lib/admin/` (`session.ts`: password check, token, cookie options, `isAdmin()`;
    `login.ts`: the rate limit; `paths.ts`: which URLs are admin; `filters.ts`: the URL's filters;
    `messages.ts`: the message actions' checks); "Log out" (`adminLogout`) deletes the cookie
  - logged in, the page lists the messages newest first ("Messages · N new"), with two shadcn `Select` filters kept
    in the URL (`?type=bug&status=new`; an unknown value = all) and, per message, buttons for the two other
    statuses and "Delete" (shadcn `AlertDialog`). Their Server Actions (`setStatus`, `deleteMessage`) check the admin
    cookie first, then their arguments (Zod), then call `refresh()` (`next/cache`): the page renders again, with the
    change, or with the password form when the cookie has expired
- no page per event: the details overlay and `/events/[id]` were removed (2026-12-16); `next.config.ts` redirects
  an old `/<locale>/events/<id>` link to the list (307). The preview pop-up (`artist-preview.tsx`) is the one view of
  an event
- the preview's first song plays by itself; on a phone only the iTunes clips do (the tap primes an `<audio>` element),
  the Deezer widget waits for a tap: `src/lib/previews/autoplay.ts`, why in feature 008's `notes.md`
- **cache** (`cacheComponents`): the functions that read the shared data use `"use cache"`
  (`src/lib/events/cache.ts`). The import clears that cache. Sessions and marks are never cached
- `src/proxy.ts` runs before each page and redirects a URL without a language (`/events` → `/fr/events`); it also
  answers 404 for the admin part when `ADMIN_PASSWORD` isn't set
- event images are plain `<img>`: `next/image` would need every venue's image domain in the config

### Tailwind CSS
- loaded by Turbopack (`next.config.ts`); global CSS and theme variables in `src/app/globals.css`
- `max-sm:` = narrower than 640 px, any device (card, filters); `phone:` = a phone's browser, a small touch screen
  (full-screen pop-ups, swipe hint), our own variant in `globals.css`; its JavaScript twin is `PHONE_QUERY` (`src/lib/phone.ts`)

- `dark:` = the visitor chose dark (`<html data-theme="dark">`), or the device is in dark mode and they didn't choose
  light; our own variant in `globals.css`. The choice is kept in `localStorage` (`src/lib/theme.ts`) and put on `<html>`
  before the page is drawn (`src/components/theme-script.tsx`), so there is no flash

### next-intl
- the language is always in the URL (`/en/…`, `/fr/…`, `/nl/…`), English by default (`src/i18n/routing.ts`)
- strings in `translations/en.json`, `fr.json`, `nl.json`; dates in Belgian time (`src/i18n/request.ts`)
- links use `Link` / `useRouter` from `src/i18n/navigation.ts`, which add the language

### PostgreSQL and Drizzle
Drizzle sits between the TypeScript code and PostgreSQL: it describes the tables in TypeScript, and it lets us write
SQL as typed function calls. It's a thin layer: we still think in SQL (select, join, where).

| Package | Role | Where it runs |
|---|---|---|
| `drizzle-orm` | queries, applying migrations | in the app (dev, test, prod) |
| `drizzle-kit` | command line: generate and apply migrations, Drizzle Studio | on the Mac only (not in the Docker image) |
| `pg` | the driver that talks to PostgreSQL | in the app |

```
src/db/schema.ts ──(db:generate)──▶ drizzle/000X.sql ──(migrate)──▶ PostgreSQL
       │                                                               ▲
       └── imported by the query files ──▶ getDb().select()… ──▶ pg ───┘
```

#### Schema: `src/db/schema.ts`
One `pgTable` per table:

```ts
export const venues = pgTable("venues", {
  code: text("code").primaryKey(),
  sourceUrl: text("source_url").notNull(), // sourceUrl in TypeScript, source_url in SQL
  categories: eventCategory("categories").array().notNull(),
});
```

- **migrations**: drizzle-kit compares this file with the last snapshot (`drizzle/meta/`)
- **queries**: `events.id` refers to a column, so a typo is a TypeScript error
- **types and values**: `typeof events.$inferSelect` is the type of a row (`src/lib/events/to-api-event.ts`),
  `eventCategory.enumValues` the list of categories (`src/lib/events/categories.ts`)

Tables: events (`venues`, `scrapeFiles`, `events`, `eventTranslations`, `eventSourceIds`, `sessions`), login (`users`, `authSessions`,
`authAccounts`, `authVerifications`), AI apps (`oauthClients`, `oauthConsents`, `oauthRefreshTokens`,
`oauthAccessTokens`, `oauthResources`, `oauthClientResources`, `oauthClientAssertions`, `authSigningKeys`), marks (`userEventMarks`; liked / disliked
artists: `artists`, `userArtistReactions`), feedback
(`feedbackMessages`, feature 003: the messages of the feedback form, read and written by `src/lib/feedback/`).

#### Connection: `src/db/index.ts`
- `getDb()` wraps a `pg` pool of up to 10 connections
- created on the first call: `next build` loads the route files without a `DATABASE_URL`
- in dev the pool is kept on `globalThis`, so a hot reload doesn't open a new one

#### Queries
A query runs when it's awaited. The samples are simplified.

**Select and join** (`src/lib/events/query.ts`); `and()` ignores `undefined`, which makes a filter optional:

```ts
await getDb()
  .selectDistinctOn([events.id], { event: events, text: { title: eventTranslations.title } })
  .from(events)
  .innerJoin(eventTranslations, eq(eventTranslations.eventId, events.id))
  .where(and(gte(events.lastSeenAt, latestImport), venue ? eq(events.venueCode, venue) : undefined));
```

**Upsert** (`src/lib/marks/marks.ts`): inserts the row, or updates it when its key already exists:

```ts
await getDb()
  .insert(userEventMarks)
  .values({ userId, eventId, seen: true })
  .onConflictDoUpdate({
    target: [userEventMarks.userId, userEventMarks.eventId],
    set: { seen: true, updatedAt: new Date() },
  });
```

**Transaction** (`src/lib/import/import-events.ts`): `getDb().transaction(async (tx) => …)`. The queries inside use
`tx`, not `getDb()`. If anything throws, everything is rolled back: a failed import changes nothing. A lock stops two
imports from running together.

**An event keeps its id** (`src/lib/import/event-ids.ts`, pure; `event-ids-store.ts`, its queries): some venues (Trix,
Forest National, Lotto Arena, AFAS Dome) build the scraper's id from the page's address, which is translated and can
change. The table `event_source_ids` remembers every scraper id and its event, so the users' marks stay on it.
- known scraper id → its event, always
- unknown → another name of an event we have? Same venue and first day, and: the same page address, else the same
  title, else (a translation only) the same image and session starts. No match → a new event
- two pages in the same file are never the same event
- a show moved to another day under a new id is a new event; `markNewDatesSeen` (`src/lib/marks/same-show.ts`), at the
  end of the import, marks it seen for the users who have seen the show (same venue + title)

**Raw SQL**: `` sql`…` `` for what the query builder doesn't have (`array_position`, `mode()`, `excluded.title`, the
import's lock). A plain value in `${…}` is sent as a parameter (`$1`), so it can't cause an SQL injection; a table or
column becomes its SQL name.

Drizzle's "relational" style (`db.query.events.findMany(…)`) is not used.

#### Migrations
1. edit `schema.ts`
2. `npm run db:generate -- --name short_description` writes `drizzle/000X_short_description.sql`
3. **read the SQL**: a rename is ambiguous (rename, or drop and create?), so `0004` was written by hand to keep the
   users' marks
4. apply it:

| Database | How |
|---|---|
| Dev | by hand: `npm run db:migrate` |
| Test | automatic in `npm test` (`test/global-setup.ts`) |
| Production | automatic: the container runs `scripts/migrate.mjs` before the server starts |

Drizzle records what it applied in the table `drizzle.__drizzle_migrations`.

#### Login
Better Auth runs its own queries through `drizzleAdapter` (`src/lib/login/auth.ts`), which maps its names to our tables
(`session` → `authSessions`, …).

More: [`database/`](database/README.md).

### Better Auth and Nodemailer
- `src/lib/login/auth.ts`: magic link valid 15 minutes, session of 30 days; the first login creates the user
- the link opens our own page with a "Log in" button, so a mail scanner can't use the link up
- **OAuth server** (feature 005), in the same `auth.ts`: an AI app gets a token for `/api/mcp` after the user's "Allow"
  - `mcp` = the OAuth server itself; `cimd` = an app's id is the address of a public document we download, so there is no
    registration; `jwt` = signs the access tokens
  - closed on purpose: `clientPrivileges` / `resourcePrivileges` (by default every logged-in user could add apps),
    `/api/auth/token` (it would sign the user's e-mail address), the scopes `openid`, `profile` and `email`
  - `src/app/.well-known/…` pass their request to Better Auth (`src/lib/login/oauth-metadata.ts`); the scopes and the MCP's
    address are in `src/lib/login/oauth.ts`
  - the pages the user sees: the login page (`login/page.tsx`, names the app) and the Allow page
    (`connect-ai/allow/page.tsx`). Both read the app's request with `readConnectRequest`
    (`src/lib/login/connect-request.ts`): it checks the signature first, and cleans and cuts the app's name
  - the login mail's link leads back to the authorize address, not to a page, so the browser goes there itself
    (`goTo` in `login/verify/actions.ts`): a `redirect()` would make Next.js fetch it and use up the app's code
  - the connected apps in the settings' Connect to AI tab (`/profile/ai`): `src/lib/login/connected-apps.ts` (list, disconnect = the permission and every token,
    in one transaction)
  - an app unused for 30 days has to be allowed again: `src/lib/login/app-permission.ts`, the one rule for the profile's
    list, the MCP and the authorize address (a `before` hook in `auth.ts`, as Better Auth keeps an "Allow" for ever)
  - `next.config.ts` forbids showing the Allow page inside another site (`frame-ancestors 'none'`)
  - endpoints: [`api-reference.md`](api-reference.md), "OAuth server"
- `src/lib/mail.ts` sends over SMTP: Mailpit in dev, Resend in production (only the `SMTP_*` variables change)
- marks (seen, interested) live in `src/lib/marks/`; the liked / disliked artists, for the thumbs and the profile's
  lists, in `src/lib/your-artists/` (`artist-lists.ts`; names are compared with `artistMatchKey`, `names.ts`)
- pasted artists that are in the other list: `addArtistsAction` writes nothing and answers their names; the profile asks
  (`profile/move-artists.tsx`) and sends the same text again with the answer, `yes` or `no`
- a tap on a mark button shows at once: it is kept in the browser tab (`src/components/marks/marks-context.tsx`, its
  `MarksProvider` is in the root layout) on top of what the server sent. The profile forgets those taps when it is
  shown (`useForgetTaps`) and its Server Actions call `refresh()`, so the thumbs and the lists always agree
- the order of the list, logged in: `sortEvents` (`src/lib/marks/sort-events.ts`), a pure function like `filterByShow`, run
  after the filters and before `paginate`. "For you" makes three groups (liked or interested, the others, disliked), each
  in the date order of `getEvents`; `?sort=date` keeps the list by date. "Seen" is left out on purpose
- `setSeenAction` answers the ids of the other dates it changed: the browser updates their cards without a reload
- the profile is **Settings** (feature 008), one page per tab under `src/app/[locale]/profile/`: `layout.tsx` (title and
  tabs, `settings-tabs.tsx`: links with `aria-current`, the open one from `usePathname()`), `page.tsx` = Profile
  (`/profile`), `artists/page.tsx` = Your artists (`/profile/artists`), `ai/page.tsx` = Connect to AI (`/profile/ai`:
  the connected AI apps, `connected-apps.tsx`, and the link to "Connect your AI"); "Your venues" is greyed, no page yet. Each page
  checks the login itself (`sessionOrLogin`, `profile/session-or-login.ts`), not the layout. The tabs' addresses and
  the old-link rule: `src/lib/settings-tabs.ts`
- `/profile/artists?artists=liked` or `?artists=disliked` opens that list; the old `/profile?artists=…` redirects there

### REST API
- `GET /api/events` needs `Authorization: Bearer <EVENTS_API_TOKEN>`; `POST /api/events/fetch` needs
  `Authorization: Bearer <EVENTS_FETCH_TOKEN>` (two tokens: reading the events doesn't allow an import)
- `GET /api/health` checks the app and the database
- details: [`api-reference.md`](api-reference.md)

### MCP server
- `src/app/api/mcp/route.ts`: tools. `search_events`, `get_event` and `list_venues` need no login;
  `list_my_artists`, `mark_event`, `react_to_artist` and a search for the user's own events need the
  user's account (an access token of the OAuth server, checked in `src/lib/mcp/caller.ts`)
- 60 requests per minute, per user with an account, per IP without (in memory, `src/lib/rate-limit.ts`)
- the event cards shown in the chat are one HTML page (`src/lib/mcp/ui/`): React and the shared parts of `event-cell/`,
  bundled by esbuild (`npm run mcp:ui`, also before each build). Its CSS comes from `globals.css`, compiled with only the
  classes the page uses by `@tailwindcss/node` and `@tailwindcss/oxide` (installed with `@tailwindcss/turbopack`)
- `get_event_songs` is only for that page: the songs of its preview
- details: [`mcp-documentation.md`](mcp-documentation.md)

### Umami (visitor statistics)
- `src/components/analytics.tsx` puts Umami's tracker in every page, only when `UMAMI_SCRIPT_URL` and
  `UMAMI_WEBSITE_ID` are set (production). URLs are sent without what follows `?` (the login token)
- `src/components/click-analytics.tsx`: one click listener; an element with `data-track="event-name"` (+
  `data-track-…` for data) records its clicks. Other actions call `track()` (`src/lib/analytics.ts`)
- anonymous events: `track()` only sends the fields of `EVENT_FIELDS` and replaces e-mail addresses with `[e-mail]`;
  `analytics.test.ts` also checks the source code (no `identify()`, no tracker call outside `track()`)
- the list of events: [task 034](features/001-v1/tasks/034%20-%20🔲%20-%20website%20-%20visitor%20statistics%20with%20Umami.md)

### Tests
- `npm test` runs `src/**/*.test.ts`. The database tests use their own database, `bel_events_test`, created and
  migrated automatically; the local PostgreSQL container must be running

### Hosting
- code on GitHub (`git@github.com:louisdedecker/events-site.git`, remote `origin`, branch `main`); Coolify (v4.7.9,
  self-hosted on the VPS; apps, databases and n8n are its resources) builds the `Dockerfile` (Next.js `standalone`
  output) and runs it at https://bel-events.supertoaster.be
- Coolify's proxy handles the domain and HTTPS; the database is its own Coolify resource (`bel-events-db`), database and
  user `postgres` (Coolify's default; the dev database on the Mac is `bel_events`)
- **backups** (feature 007): Coolify backs up `bel-events-db` every night at 03:00, kept 7 days on the VPS and 30 days on
  Cloudflare R2 (EU). How it works, "Back up now": [backups.md](database/backups.md)
- steps: [task 008](features/001-v1/tasks/008%20-%20✅%20-%20deploy%20on%20Coolify%20-%20bel-events.supertoaster.be.md)
- **admin password** (feature 003), a step for the owner: in Coolify, `bel-events-app` → Environment Variables,
  add `ADMIN_PASSWORD` (generate one with `openssl rand -base64 24`, keep it in a password manager), then redeploy.
  Without it the admin part stays a 404. Changing it later logs out every admin browser
- the image stays small (~350 MB): the rules and the size check are in [docker-images.md](docker-images.md)

## Dev and production

| | Dev (Mac) | Production (Coolify) |
|---|---|---|
| App | `npm run dev`, http://localhost:3000 | Docker container, https://bel-events.supertoaster.be |
| Database | Docker, `localhost:5434` | `bel-events-db`, internal network only |
| Mail | Mailpit, http://localhost:8025 | Resend (SMTP) |
| Visitor statistics | none (variables not set) | https://umami-analytics.supertoaster.be |
| Scraped files | `data/shared` (copied with `vps-download-shared-json.sh`) | `/data/shared`, written by n8n |
| Variables | `.env.local` | set in the Coolify UI |
| Admin part | `ADMIN_PASSWORD` in `.env.local`, http://localhost:3000/en/admin | `ADMIN_PASSWORD` in Coolify, https://bel-events.supertoaster.be/en/admin |

`.env.example` lists every variable; the app reads them through `src/lib/env.ts`.

## Commands

| Command | What it does |
|---|---|
| `npm run db:up` | starts the local PostgreSQL |
| `docker compose up -d mailpit` | starts the local mail server |
| `npm run dev` | starts the app |
| `npm test` | runs the tests |
| `npm run lint` · `npm run typecheck` | checks the code |
| `npm run build` | builds for production |
| `npm run db:generate` · `npm run db:migrate` | creates · applies a migration |
| `npm run db:studio` | opens Drizzle Studio to browse the data |
| `npm run db:pull` | replaces the dev database with the latest prod backup on the VPS; `npm run db:pull -- <file.dmp>`: with a backup file already downloaded ([how](database/local-database.md#prod-data-on-the-mac-npm-run-dbpull)) |

## Folders

| Folder | Content |
|---|---|
| `src/app/` | pages and API routes |
| `src/components/` | React components (`EventCard` is shared by every list and the preview, its look in `event-cell/` also by the chat) |
| `src/lib/` | the logic: admin, events, feedback, import, login, marks, MCP, venues, your artists |
| `src/db/`, `drizzle/` | schema and connection, migrations |
| `src/i18n/`, `translations/` | language setup, strings |
| `test/` | test setup and fixtures |
| `scripts/` | production migrations, MCP cards build, import of the prod database (`db:pull`) |
| `docs/` | features (specs, tasks), reference documents, the task log |
