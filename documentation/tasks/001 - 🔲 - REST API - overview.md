# REST API: overview

This is the entry point for the **REST API part** of the project (see `documentation/specs/api-specs.md`).
Every task below has its own document in this folder. Do them in order: each one builds on the previous ones.
`GET` comes after the import because it reads the database, which the import fills.

| # | Task | Document | Depends on |
|---|------|----------|------------|
| 002 | Scaffold the Next.js + TypeScript project | `002 - ✅ - REST API - nextjs project setup.md` | – |
| 003 | Install PostgreSQL (local + VPS) and connect it | `003 - 🔲 - REST API - postgresql setup.md` | 002 |
| 004 | Design the tables + write the schema documentation | `004 - ✅ - REST API - database schema.md` | 003 |
| 005 | `POST /api/events/fetch`: read the JSON files and import them into PostgreSQL | `005 - ✅ - REST API - POST events fetch import.md` | 004 |
| 006 | `GET /api/events`: query PostgreSQL | `006 - 🔲 - REST API - GET events endpoint.md` | 005 |
| 008 | Deploy on the VPS, next to n8n | `008 - 🔲 - REST API - deployment on the VPS.md` | all |
| 009 | CI/CD: push to `main` → GitHub Actions checks → Coolify deploy | `009 - 🔲 - REST API - CI CD github actions to coolify.md` | 008 |
| 010 | Database GUI to browse the data (Drizzle Studio, pgAdmin in Docker, desktop app over SSH) | `010 - 🔲 - REST API - database GUI to browse the data.md` | 004 |

**Later (not planned yet, so no number):**

| Task | Document | Depends on |
|------|----------|------------|
| Nightly PostgreSQL backups on Coolify, before the first real user | `LATER - postgresql backups on coolify.md` | 003 |
| Protect the API against abuse (rate limiting, caching) | `LATER - abuse protection.md` | 006 |
| MCP server in the same Next.js app (`/api/mcp`) | `LATER - MCP server.md` | 006 |
| Choose the final project name (working name `bel-events`, all ideas collected) | `LATER - project name.md` | – |
| Bruno collection for the API (replaces the binary Paw file) | `LATER - bruno collection.md` | 006 |

---

## Where the data comes from (short reminder)

The n8n scrapers (other project: `20260611 scraper - events - api`) write **one JSON file per venue and language**:

```
/data/shared/scraped-events-<language>-<venue code>.json     e.g. scraped-events-fr-ab.json
```

Each file is one `ScrapeResult` envelope holding `events: Event[]`. The full format is in
`events-documentation/events-entities.ts` and `events-documentation.md` of that project. We copy the TypeScript types
into this project in task 002.

```
 n8n container (daily 08:00)                    our Next.js app (same VPS)
 ┌─────────────────────────┐  writes  ┌─────────────────────┐  reads  ┌────────────────────────┐  writes  ┌────────────┐
 │ scraper - events - loop │ ───────▶ │ /data/shared/*.json │ ◀────── │ POST /api/events/fetch │ ───────▶ │ PostgreSQL │
 └────────────┬────────────┘          └─────────────────────┘         └────────────────────────┘          └─────┬──────┘
              │ then calls POST /api/events/fetch                                                               │ reads
              └──────────────────────────────────────────────▶          ┌────────────────────────┐              │
                                                                         │ GET /api/events        │ ◀────────────┤
                                                                         │ website, later the MCP │ ◀────────────┘
                                                                         └────────────────────────┘
```

The JSON files are only the **input of the import**. Everything else (API, website, MCP) reads PostgreSQL.

---

## Open questions for you

1. ~~Docker / reverse proxy?~~ Answered: the VPS runs **Coolify** (n8n is a Coolify resource, Coolify's proxy
   handles HTTPS). Task 008 still needs the name of n8n's volume behind `/data/shared`.
2. ~~Separate database?~~ Answered: our own Coolify PostgreSQL resource (task 003), independent of n8n's.
