# Database documentation

Reference documents about the **PostgreSQL database** of bel-events: how it runs, what's in it, how to use it.
They describe the project **as it is now** and are kept up to date. The *why* and the *how we built it* stay in the
task documents (`../tasks/`).

## Documents

| Document | Content | Status |
|---|---|---|
| [`local-database.md`](local-database.md) | the dev database on the Mac (Docker): ports, daily commands, DBeaver, Drizzle Studio, prod data on the Mac (`npm run db:pull`), reset, troubleshooting | ✅ |
| [`schema.md`](schema.md) | table structure, based on the scraped JSON format: every table, column, key and index, why, example queries | ✅ |
| [`migrations.md`](migrations.md) | how structure changes are made and applied (dev / test / prod), the list of migrations, troubleshooting | ✅ |
| [`backups.md`](backups.md) | backups of the prod database: how, where, how often, "Back up now", restore (three cases), settings, concepts | ✅ |

## Quick facts

| | Dev (Mac) | Prod (Coolify) |
|---|---|---|
| PostgreSQL | 18 (`postgres:18-alpine`), Docker | 18 (`postgres:18-alpine`), Coolify resource `bel-events-db` |
| Address | `localhost:5434` | internal Docker network only, never public |
| Database / user | `bel_events` / `bel_events` (tests: `bel_events_test`) | `bel_events` / `bel_events` (+ read-only `bel_events_dev_ro`) |
| Structure changes | `npm run db:generate` → `npm run db:migrate` (see `migrations.md`) | migrations run automatically at each deploy, before the app starts (task 008); deploy on push: task 009 |
| GUI | DBeaver on `localhost:5434`, Drizzle Studio (`npm run db:studio`) | DBeaver over SSH, read-only user |

Code: `src/db/index.ts` (connection pool), `src/db/schema.ts` (tables), `drizzle.config.ts` (drizzle-kit),
`drizzle/` (generated migrations, committed).

## Related tasks

| Task | Topic |
|---|---|
| `003 - 🔲 - REST API - postgresql setup.md` | dev and prod setup, Drizzle connection, dev vs prod, migrations flow |
| `004 - ✅ - REST API - database schema.md` | table design and first migration |
| `010 - 🔲 - REST API - database GUI to browse the data.md` | DBeaver, Drizzle Studio, pgAdmin, useful queries |
| [feature 007](../features/007-backup-db/) | backups of the prod database |
