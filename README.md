# bel-events

Upcoming cultural events in Belgium (concerts, theatre, exhibitions…), scraped from the venues' own websites and
searchable in English, French and Dutch.

- **Live**: https://bel-events.supertoaster.be
- **Venues**: Antwerp (AFAS Dome, Lotto Arena, Trix), Brussels (Ancienne Belgique, Botanique, Cirque Royal,
  Forest National, La Madeleine), Liège (OM, Reflektor)

One Next.js app serves three things from the same PostgreSQL database:

- the **website** (`/en/events`, `/fr/events`, `/nl/events`): filters, search, magic-link login, mark events as
  seen / interested, like artists
- a **REST API** (`GET /api/events`, with a Bearer token)
- an **MCP server** (`/api/mcp`): lets AI assistants such as Claude search the events

The scraping itself (n8n) is a separate project: it writes JSON files and calls `POST /api/events/fetch`, which
imports them into the database.

## Tech stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 + shadcn/ui · next-intl · PostgreSQL 18 +
Drizzle ORM · Better Auth · Nodemailer · Zod · Vitest · Docker / Coolify.
Details: [docs/project-documentation.md](docs/project-documentation.md).

## Run it locally

Requirements: Node.js 22 (`.nvmrc`), Docker.

```bash
npm install
cp .env.example .env.local      # then fill in the values (see the comments in the file)
npm run db:up                   # PostgreSQL in Docker
docker compose up -d mailpit    # Mailpit: catches the login mails (see below)
npm run db:migrate              # create the tables
npm run dev                     # http://localhost:3000
```

### Mails in dev: Mailpit

The site logs you in with a link sent by e-mail. In dev, those mails never reach a real inbox: they go to
[Mailpit](https://mailpit.axllent.org), a fake mail server in Docker (`docker-compose.yml`) that catches every mail
the app sends.

- inbox: **http://localhost:8025**: open it, click the mail, click the login link
- the app sends to Mailpit's SMTP port `1025` (`SMTP_HOST=localhost`, `SMTP_PORT=1025` in `.env.example`, no user /
  password)
- production sends through Resend instead: only the `SMTP_*` variables change

| Command | What it does |
|---|---|
| `npm run dev` | development server |
| `npm test` | tests (needs the database container running) |
| `npm run lint` / `npm run typecheck` | checks |
| `npm run build` | production build |
| `npm run db:generate` | new migration from `src/db/schema.ts` |
| `npm run db:studio` | browse the database |

## Documentation

- [docs/project-documentation.md](docs/project-documentation.md): stack, folders, how each part works
- [docs/api-reference.md](docs/api-reference.md): REST API endpoints
- [docs/mcp-documentation.md](docs/mcp-documentation.md): the MCP server
- [docs/database/](docs/database/README.md): the database
- [docs/features.md](docs/features.md): features, specs and tasks

This project is also a learning exercise: it is built with [Claude Code](https://claude.com/claude-code), and the
`docs/` folder records the decisions and steps along the way.

## License

[MIT](LICENSE)
