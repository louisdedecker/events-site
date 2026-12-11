# API specs

What the backend (REST API + MCP server) must do. The *how* lives in the task documents
(`docs/features/001-v1/tasks/`, entry point `001 - 🔲 - REST API - overview.md`); the exact, current contract of each
endpoint lives in `docs/api-reference.md`.

## Decisions (D1–D6, agreed on 2026-11-28)

| # | Decision |
|---|----------|
| D1 | **One Next.js app** for both the API (Route Handlers in `src/app/api/`) and the website |
| D2 | Every endpoint lives under `/api`, because `/events` is the website page |
| D3 | The import is `POST /api/events/fetch`: it's a command, not "store this resource" |
| D4 | PostgreSQL accessed with **Drizzle ORM** on top of `pg`; migrations are generated `.sql` files, committed |
| D5 | The API reads **PostgreSQL**, never the JSON files: the DB is the single source of truth for the API, the website and the MCP server |
| D6 | Abuse protection: rate limit per IP in Coolify's proxy (Traefik) + in-app limiter (JSON `429`) + `Cache-Control` |

## Context
- hosted on the same VPS as the n8n that scrapes the data (Coolify, see `CLAUDE.md` "hosting")
- data source: the n8n scrapers write one JSON file per venue and language; format documented in the scraper
  project, `20260611 scraper - events - api/documentation/events-documentation`

## Endpoints

### `GET /api/events`
- auth token: `EVENTS_API_TOKEN` in `.env`, sent as `Authorization: Bearer …` (2026-12-11: not public; its own token,
  not the import's)
- params:
  - `venue`
  - `language`, with a fallback **en → fr → nl** per event
  - (added in task 011) `category`, `q` (free-text search)
  - (added in task 021) `when` (`today` / `week` / `month`)
  - (added 2026-11-30) `from` / `to`: a date range, `YYYY-MM-DD`, both days included; they replace `when`
- reads **PostgreSQL**, never the JSON files (D5)
- returns the same JSON shape as the n8n endpoint `GET /webhook/scraper/events` (bare array of `Event`)
- abuse protection (D6): Traefik rate limit + in-app limiter (JSON `429`) + `Cache-Control`
  - `Cache-Control` is done; the rate limiting is `abuse protection.md`

### `POST /api/events/fetch`
- auth token: `EVENTS_FETCH_TOKEN` in `.env`, sent as `Authorization: Bearer …`
- reads the scraped JSON files and upserts them all into PostgreSQL, **in one transaction**
- the **only** code that reads the JSON files
- called by n8n at the end of the scrape loop

### `GET /api/artist-audio` (task 035)
- param `name`: where to listen to the artist's top tracks: Deezer widget, else iTunes 30 s clips, else a YouTube
  search link (`docs/api-reference.md`)
- no key; upstream answers cached in memory; rate limited per IP (JSON `429`); no audio stored or proxied
- used by the website's ▶ Preview button, later by the mobile app

### Planned
- endpoints for the logged-in user's reactions (like / dislike / interested), e.g. `/api/me/reactions`, needed by
  the mobile app (see `mobile-app-specs.md`); the logic lives in plain functions in `src/lib` shared by the
  website, the API and the MCP server (task 013)
- venue suggestion (see `website-specs.md`)

## Database
- PostgreSQL, database and user `bel_events`
- stores the scraped events (for search / filter) and the users' likes / dislikes / "interested" marks
- setup: task 003 and `docs/database/`; table structure: `docs/database/schema.md`

## MCP server
- full spec: `mcp-specs.md`
- an MCP server that lets users perform the same actions as the user-facing website (consult events, like,
  dislike, interested)
- in the same Next.js app at `/api/mcp`: task 024 (plan), tasks 025–027 (build); v1 is read-only, open, rate limited
- uses the same users as the website (task 013)
