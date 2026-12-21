# Tasks log

One entry per task I asked Claude Code to perform, newest at the bottom (rules in `CLAUDE.md`, section "# tasks").

- 2026-11-28 00:29 · Add "# tasks" section and task log rule to CLAUDE.md
  Moved the task document rules under a new "# tasks" heading in CLAUDE.md, added the log rule, created this file.
- 2026-11-28 00:34 · Dev against the hosted database (read-only, SSH tunnel) · [003 - 🔲 - REST API - postgresql setup.md](features/001-v1/tasks/003%20-%20🔲%20-%20REST%20API%20-%20postgresql%20setup.md) (section A4)
- 2026-11-28 00:34 · CI/CD: push to main → GitHub Actions → Coolify · [009 - 🔲 - deploy on push only if checks pass.md](features/001-v1/tasks/009%20-%20🔲%20-%20deploy%20on%20push%20only%20if%20checks%20pass.md)
- 2026-11-28 00:37 · Summarise what the site does + suggest project names
  Answered in chat only (no files changed besides this log).
- 2026-11-28 00:39 · Project names that also fit movies / culture events
  Answered in chat only (no files changed besides this log).
- 2026-11-28 00:42 · Original project names mixing "Kaleido" with events
  Answered in chat only (no files changed besides this log).
- 2026-11-28 00:44 · Execute task 002: Next.js project setup · [002 - ✅ - REST API - nextjs project setup.md](features/001-v1/tasks/002%20-%20✅%20-%20REST%20API%20-%20nextjs%20project%20setup.md)
- 2026-11-28 00:44 · English-only project names (kaleido + events)
  Answered in chat only (no files changed besides this log).
- 2026-11-28 00:52 · More naming approaches for the project (English)
  Answered in chat only (no files changed besides this log).
- 2026-11-28 00:56 · Store all project name ideas in a LATER task · [project name.md](features/001-v1/tasks/project%20name.md)
- 2026-11-28 01:05 · Database GUI to browse the data (pgAdmin, Drizzle Studio, desktop app) · [010 - 🔲 - REST API - database GUI to browse the data.md](features/001-v1/tasks/010%20-%20🔲%20-%20REST%20API%20-%20database%20GUI%20to%20browse%20the%20data.md)
- 2026-11-28 01:16 · Next steps after creating the Coolify PostgreSQL resource · [003 - 🔲 - REST API - postgresql setup.md](features/001-v1/tasks/003%20-%20🔲%20-%20REST%20API%20-%20postgresql%20setup.md) (A1 → A1b)
- 2026-11-28 01:17 · Is Drizzle Studio the best database GUI?
  Answered in chat only: compared Drizzle Studio, pgAdmin and desktop GUIs (no files changed besides this log).
- 2026-11-28 01:19 · Write the database GUI comparison and choice into task 003 · [003 - 🔲 - REST API - postgresql setup.md](features/001-v1/tasks/003%20-%20🔲%20-%20REST%20API%20-%20postgresql%20setup.md) (section "Which tool to look at the data")
- 2026-11-28 01:22 · DBeaver installed: next steps to connect it
  Answered in chat only: checked project state (no docker-compose.yml / DB yet), listed the steps (no files changed besides this log).
- 2026-11-28 01:23 · How to define the database locally and "push" it to prod
  Answered in chat only: schema.ts → migration files → git → Coolify runs them (no files changed besides this log).
- 2026-11-28 01:31 · Name the project Eventualist (Coolify project, PostgreSQL resource / database / user, package.json) · [project name.md](features/001-v1/tasks/project%20name.md)
- 2026-11-28 01:32 · Where to save docker-compose.yml (task 003 B1)
  Answered in chat only: repo root, next to package.json (no files changed besides this log).
- 2026-11-28 09:28 · Create docker-compose.yml and start the local PostgreSQL 18 (port 5434) · [003 - 🔲 - REST API - postgresql setup.md](features/001-v1/tasks/003%20-%20🔲%20-%20REST%20API%20-%20postgresql%20setup.md) (part B)
  Port 5432 was taken by Homebrew PostgreSQL 17, so the Docker DB is on localhost:5434; .env files and docs updated.
- 2026-11-28 09:30 · Explain what docker-compose.yml does and how the local DB runs
  Answered in chat only (no files changed besides this log).
- 2026-11-28 09:33 · Document the local Docker database · [local-database.md](database/local-database.md)
- 2026-11-28 09:38 · Rename the project to the working name bel-events (PostgreSQL: bel_events), local DB recreated · [project name.md](features/001-v1/tasks/project%20name.md)
  Eventualist dropped; name task back to LATER; Coolify/resources/package use bel-events, database/user bel_events.
- 2026-11-28 09:45 · DBeaver connection settings for the local database
  Answered in chat only (no files changed besides this log).
- 2026-11-28 09:46 · DBeaver error "role bel_events does not exist": port 5432 (Homebrew) instead of 5434
  Answered in chat only (no files changed besides this log).
- 2026-11-28 09:47 · Connected to the local DB in DBeaver: next steps
  Answered in chat only (no files changed besides this log).
- 2026-11-28 09:49 · Can old scraped events be deleted once users like/attend them?
  Answered in chat only (no files changed besides this log).
- 2026-11-28 09:51 · Execute task 003 part C: Drizzle connected (db pool, drizzle.config, db:* scripts, /api/health checks the DB, APP_ENV) · [003 - 🔲 - REST API - postgresql setup.md](features/001-v1/tasks/003%20-%20🔲%20-%20REST%20API%20-%20postgresql%20setup.md)
- 2026-11-28 09:53 · Explain the DBeaver navigator tree (schemas drizzle/public, other folders)
  Added section 7 "What you see in DBeaver" to docs/local-database.md.
- 2026-11-28 09:57 · Create docs/database/ (README index, local-database.md moved there, schema.md planned) + "# documentation" section in CLAUDE.md · [README.md](database/README.md)
- 2026-11-28 09:58 · Add rule to CLAUDE.md: commit after each task, task title as commit message
  New "## commit after each task" section under "# tasks"; the two previous tasks committed separately.
- 2026-11-28 09:59 · Execute task 004: database schema (5 tables, first migration, docs/database/schema.md) · [004 - ✅ - REST API - database schema.md](features/001-v1/tasks/004%20-%20✅%20-%20REST%20API%20-%20database%20schema.md)
- 2026-11-28 10:04 · Execute task 005: POST /api/events/fetch (import JSON files into PostgreSQL, tests on a separate test database) · [005 - ✅ - REST API - POST events fetch import.md](features/001-v1/tasks/005%20-%20✅%20-%20REST%20API%20-%20POST%20events%20fetch%20import.md)
  Also fixed: db pool crashed the app when an idle connection died (missing "error" listener).
- 2026-11-28 10:05 · Execute task 006: GET /api/events (reads PostgreSQL, language fallback per event, current events only) · [006 - ✅ - REST API - GET events endpoint.md](features/001-v1/tasks/006%20-%20✅%20-%20REST%20API%20-%20GET%20events%20endpoint.md)
- 2026-11-28 10:06 · Document EVENTS_DATA_DIR (where the import reads the JSON files, locally and on the server) in task 005 · [005 - ✅ - REST API - POST events fetch import.md](features/001-v1/tasks/005%20-%20✅%20-%20REST%20API%20-%20POST%20events%20fetch%20import.md)
- 2026-11-28 10:21 · Rename task 007 (abuse protection) to LATER and update references · [abuse protection.md](features/001-v1/tasks/abuse%20protection.md)
- 2026-11-28 10:27 · Document Drizzle Studio in local-database.md
  Added a "Drizzle Studio" subsection to section 4 (how to start it, what it does, gotchas) and updated the database README.
- 2026-11-28 10:40 · Store venues.categories as event_category[] (same enum as events.category)
  Migration 0001 changes the column type; the import drops unknown venue categories (knownCategories) instead of failing. Docs and tests updated.
- 2026-11-28 10:50 · Document how to apply migrations (docs/database/migrations.md)
  New reference page (dev / test / prod, how Drizzle tracks applied migrations, workflow, troubleshooting); fixed stale migration notes in local-database.md, README and schema.md.
- 2026-11-28 10:55 · Note in migrations.md: the success line is hidden in IDE run windows
  drizzle-kit overwrites its spinner with terminal codes the IDE console doesn't render; trust the exit code instead.
- 2026-11-28 10:36 · Create task 011: setup website - display items (public /events page, filters on category, venue, search) · [011 - ✅ - setup website - display items.md](features/001-v1/tasks/011%20-%20✅%20-%20setup%20website%20-%20display%20items.md)
- 2026-11-28 11:05 · Add download-shared.sh: download the scraped json files from the VPS
  rsync ubuntu@<vps-host>:/opt/data/shared/ into ./data/shared (gitignored); host can be overridden with VPS_HOST.
- 2026-11-28 11:15 · Gitignore vps-download-shared-json.sh
  Added /vps-download-shared-json.sh (renamed from download-shared.sh) to .gitignore and untracked it (git rm --cached); the file stays on disk.
- 2026-11-28 11:00 · Add API endpoint documentation rule to CLAUDE.md
  Every new or changed API endpoint must be documented in docs/api-reference.md (path, params, response, curl example).
- 2026-11-28 11:00 · Document existing API endpoints in docs/api-reference.md
  GET /api/health, GET /api/events, POST /api/events/fetch: route file, auth, params, responses, curl examples.
- 2026-11-28 11:05 · Create later task: Bruno collection for the API · [bruno collection.md](features/001-v1/tasks/bruno%20collection.md)
- 2026-11-28 11:20 · Execute task 011: setup website - display items · [011 - ✅ - setup website - display items.md](features/001-v1/tasks/011%20-%20✅%20-%20setup%20website%20-%20display%20items.md)
- 2026-11-28 11:13 · Website event card: tapping the thumbnail opens the event link
  Wrapped the thumbnail in the same link as the title (src/components/event-card.tsx), hidden from keyboard/screen readers.
- 2026-11-28 11:16 · Execute task 012: website - results per page · [012 - ✅ - website - results per page.md](features/001-v1/tasks/012%20-%20✅%20-%20website%20-%20results%20per%20page.md)
- 2026-11-28 11:16 · Website event card: play button that opens a YouTube search for the event title
  Concert cards only (per CLAUDE.md): red "▶ Play" link to youtube.com/results?search_query=<title>, in src/components/event-card.tsx (+ test).
- 2026-11-28 11:17 · Create task 013: website - authentication (analysis + plan) · [013 - ✅ - website - authentication.md](features/001-v1/tasks/013%20-%20✅%20-%20website%20-%20authentication.md)
- 2026-11-28 16:26 · Website event card: info button that opens the event details in an overlay
  ⓘ button on every card opens a native <dialog> (src/components/info-dialog.tsx, client) with the full event (src/components/event-details.tsx, server, + test).
- 2026-11-28 16:32 · Website event card: info button on the far right of the card
  Moved the ⓘ out of the Play row into its own column at the card's right edge (text column is now flex-1), in src/components/event-card.tsx.
- 2026-11-28 16:50 · Execute task 014: website - event detail overlay · [014 - ✅ - website - event detail overlay.md](features/001-v1/tasks/014%20-%20✅%20-%20website%20-%20event%20detail%20overlay.md)
- 2026-11-28 23:33 · Task 013: analyse auth for web now + mobile app later · [013 - ✅ - website - authentication.md](features/001-v1/tasks/013%20-%20✅%20-%20website%20-%20authentication.md)
- 2026-11-28 23:50 · Fill in the API, website and mobile app specs
  Moved the product sections of CLAUDE.md to docs/features/001-v1/specs/ (api, website, mobile app); CLAUDE.md now points to them.
- 2026-11-28 23:53 · CLAUDE.md: About this project on top, uppercase H1 titles
  Moved "# ABOUT THIS PROJECT" to the top of CLAUDE.md and wrote every level-1 heading in capitals.
- 2026-11-28 23:59 · Task 015: website - compact filters and info button · [015 - ✅ - website - compact filters and info button.md](features/001-v1/tasks/015%20-%20✅%20-%20website%20-%20compact%20filters%20and%20info%20button.md)
- 2026-11-29 00:30 · Task 016: website - live filters and card buttons · [016 - ✅ - website - live filters and card buttons.md](features/001-v1/tasks/016%20-%20✅%20-%20website%20-%20live%20filters%20and%20card%20buttons.md)
- 2026-11-29 00:15 · Task 017: website - fix 404 instead of the detail overlay · [017 - ✅ - website - fix 404 instead of the detail overlay.md](features/001-v1/tasks/017%20-%20✅%20-%20website%20-%20fix%20404%20instead%20of%20the%20detail%20overlay.md)
- 2026-11-29 00:25 · Task 018: website - detail overlay close button, scroll lock and date · [018 - ✅ - website - detail overlay close button, scroll lock and date.md](features/001-v1/tasks/018%20-%20✅%20-%20website%20-%20detail%20overlay%20close%20button,%20scroll%20lock%20and%20date.md)
- 2026-11-29 00:23 · Task 019: website - layout, footer and multilingual EN FR NL · [019 - ✅ - website - layout, footer and multilingual EN FR NL.md](features/001-v1/tasks/019%20-%20✅%20-%20website%20-%20layout,%20footer%20and%20multilingual%20EN%20FR%20NL.md)
- 2026-11-29 00:35 · Add MCP and RAG specs intro
  Wrote a basic intro in `specs/mcp-specs.md` and `specs/rag-specs.md`; `api-specs.md` links to the MCP spec.
- 2026-11-29 00:45 · Task 020: website - detail header order and clickable image · [020 - ✅ - website - detail header order and clickable image.md](features/001-v1/tasks/020%20-%20✅%20-%20website%20-%20detail%20header%20order%20and%20clickable%20image.md)
- 2026-11-29 01:00 · Website - remove the "Events" page title
  Removed the `<h1>` from `/[locale]/events` (the top bar names the site); the browser tab title stays.
- 2026-11-29 01:10 · Task 021: website - date filter this week this month · [021 - ✅ - website - date filter this week this month.md](features/001-v1/tasks/021%20-%20✅%20-%20website%20-%20date%20filter%20this%20week%20this%20month.md)
- 2026-11-29 01:20 · Task 022: website - hide past events · [022 - ✅ - website - hide past events.md](features/001-v1/tasks/022%20-%20✅%20-%20website%20-%20hide%20past%20events.md)
- 2026-11-29 01:30 · Task 023: website - date filter today option
  Added "Today" to the date dropdown and `?when=today` (site + API); translations, tests, api-reference.md and spec updated.
- 2026-11-29 01:40 · Rename task files to 3-digit numbers with a status emoji
  `00021 - x.md` → `021 - ✅ - x.md` (🔲 if a subtask is open); all links and "task 000NN" mentions updated, rule in CLAUDE.md.
- 2026-11-29 00:47 · Add GitHub remote origin
  `git remote add origin git@github.com:louisdedecker/bel-events.git` (not pushed yet).
- 2026-11-29 00:49 · Rename messages/ folder to translations/
  Translation files moved to `translations/{en,fr,nl}.json`; imports in `src/i18n/request.ts` and tests, spec and task docs updated.
- 2026-11-29 00:51 · Note GitHub hosting in CLAUDE.md
  Added the GitHub repo (`origin`, `main`) to the "## hosting" section.
- 2026-11-29 01:05 · Task 009: list the npm scripts the CI workflow runs · [009 - 🔲 - deploy on push only if checks pass.md](features/001-v1/tasks/009%20-%20🔲%20-%20deploy%20on%20push%20only%20if%20checks%20pass.md)
- 2026-11-29 00:57 · Plan task 008: deploy on Coolify at bel-events.supertoaster.be · [008 - ✅ - deploy on Coolify - bel-events.supertoaster.be.md](features/001-v1/tasks/008%20-%20✅%20-%20deploy%20on%20Coolify%20-%20bel-events.supertoaster.be.md)
- 2026-11-29 01:15 · Create task 023: implement tests · [023 - 🔲 - tests - implement tests.md](features/001-v1/tasks/023%20-%20🔲%20-%20tests%20-%20implement%20tests.md)
- 2026-11-29 01:01 · Require a "# Status" section at the end of every spec file
  Added the rule (emoji status per item, task number) to "## Parts and specs" in CLAUDE.md.
- 2026-11-29 01:20 · Tick task 006: same events as the n8n endpoint · [006 - ✅ - REST API - GET events endpoint.md](features/001-v1/tasks/006%20-%20✅%20-%20REST%20API%20-%20GET%20events%20endpoint.md)
- 2026-11-29 01:30 · Task 008: explain how to create EVENTS_FETCH_TOKEN · [008 - ✅ - deploy on Coolify - bel-events.supertoaster.be.md](features/001-v1/tasks/008%20-%20✅%20-%20deploy%20on%20Coolify%20-%20bel-events.supertoaster.be.md)
- 2026-11-30 11:08 · Task 008: rewrite as a clear deploy guide · [008 - ✅ - deploy on Coolify - bel-events.supertoaster.be.md](features/001-v1/tasks/008%20-%20✅%20-%20deploy%20on%20Coolify%20-%20bel-events.supertoaster.be.md)
- 2026-11-30 11:09 · Execute task 008: Dockerfile, build without DATABASE_URL · [008 - ✅ - deploy on Coolify - bel-events.supertoaster.be.md](features/001-v1/tasks/008%20-%20✅%20-%20deploy%20on%20Coolify%20-%20bel-events.supertoaster.be.md)
- 2026-11-30 11:10 · Task 008: document the Coolify "Git Repository with GitHub App" settings · [008 - ✅ - deploy on Coolify - bel-events.supertoaster.be.md](features/001-v1/tasks/008%20-%20✅%20-%20deploy%20on%20Coolify%20-%20bel-events.supertoaster.be.md)
- 2026-11-30 11:12 · Task 008: explain dev compose file vs prod Coolify database · [008 - ✅ - deploy on Coolify - bel-events.supertoaster.be.md](features/001-v1/tasks/008%20-%20✅%20-%20deploy%20on%20Coolify%20-%20bel-events.supertoaster.be.md)
- 2026-11-30 11:19 · Task 008: debug "no available server" (missing env variables) · [008 - ✅ - deploy on Coolify - bel-events.supertoaster.be.md](features/001-v1/tasks/008%20-%20✅%20-%20deploy%20on%20Coolify%20-%20bel-events.supertoaster.be.md)
- 2026-11-30 11:19 · Task 008: say the Coolify env variables must be set before deploying · [008 - ✅ - deploy on Coolify - bel-events.supertoaster.be.md](features/001-v1/tasks/008%20-%20✅%20-%20deploy%20on%20Coolify%20-%20bel-events.supertoaster.be.md)
- 2026-11-30 11:23 · Task 008: where to find DATABASE_URL (Postgres URL internal) · [008 - ✅ - deploy on Coolify - bel-events.supertoaster.be.md](features/001-v1/tasks/008%20-%20✅%20-%20deploy%20on%20Coolify%20-%20bel-events.supertoaster.be.md)
- 2026-11-30 11:51 · Task 008: explain why the health check matters · [008 - ✅ - deploy on Coolify - bel-events.supertoaster.be.md](features/001-v1/tasks/008%20-%20✅%20-%20deploy%20on%20Coolify%20-%20bel-events.supertoaster.be.md)
- 2026-11-30 11:56 · Task 008 done: site live at https://bel-events.supertoaster.be · [008 - ✅ - deploy on Coolify - bel-events.supertoaster.be.md](features/001-v1/tasks/008%20-%20✅%20-%20deploy%20on%20Coolify%20-%20bel-events.supertoaster.be.md)
- 2026-11-30 11:59 · Task 009: keep only the deploy-if-checks-pass part · [009 - 🔲 - deploy on push only if checks pass.md](features/001-v1/tasks/009%20-%20🔲%20-%20deploy%20on%20push%20only%20if%20checks%20pass.md)
- 2026-11-30 12:10 · Task 010: Drizzle Studio on the prod database through the SSH tunnel · [010 - 🔲 - REST API - database GUI to browse the data.md](features/001-v1/tasks/010%20-%20🔲%20-%20REST%20API%20-%20database%20GUI%20to%20browse%20the%20data.md)
- 2026-11-30 12:25 · Task 010: Drizzle Studio on prod, easy way and better way · [010 - 🔲 - REST API - database GUI to browse the data.md](features/001-v1/tasks/010%20-%20🔲%20-%20REST%20API%20-%20database%20GUI%20to%20browse%20the%20data.md)
- 2026-11-30 12:40 · Task 013: decision, start with magic link only · [013 - ✅ - website - authentication.md](features/001-v1/tasks/013%20-%20✅%20-%20website%20-%20authentication.md)
- 2026-11-30 12:55 · Task 013: e-mail providers compared, decision Resend · [013 - ✅ - website - authentication.md](features/001-v1/tasks/013%20-%20✅%20-%20website%20-%20authentication.md)
- 2026-11-30 13:05 · Task 013: decision, send from login@mail.supertoaster.be · [013 - ✅ - website - authentication.md](features/001-v1/tasks/013%20-%20✅%20-%20website%20-%20authentication.md)
- 2026-11-30 13:15 · Task 013: decisions 30-day sessions, Google login and mobile app later · [013 - ✅ - website - authentication.md](features/001-v1/tasks/013%20-%20✅%20-%20website%20-%20authentication.md)
- 2026-11-30 20:48 · Add /secrets to .gitignore
  Added the /secrets folder to .gitignore so local keys and credentials are never committed.
- 2026-11-30 20:51 · Task 013: where things go on the site, facts and open questions · [013 - ✅ - website - authentication.md](features/001-v1/tasks/013%20-%20✅%20-%20website%20-%20authentication.md)
- 2026-11-30 20:52 · Task 013: decision, Log in button right of the language button · [013 - ✅ - website - authentication.md](features/001-v1/tasks/013%20-%20✅%20-%20website%20-%20authentication.md)
- 2026-11-30 20:53 · Task 013: decision, Profile button with e-mail and Log out · [013 - ✅ - website - authentication.md](features/001-v1/tasks/013%20-%20✅%20-%20website%20-%20authentication.md)
- 2026-11-30 20:54 · Task 013: decision, Profile button opens a profile page · [013 - ✅ - website - authentication.md](features/001-v1/tasks/013%20-%20✅%20-%20website%20-%20authentication.md)
- 2026-11-30 20:55 · Task 013: decision, login page URLs · [013 - ✅ - website - authentication.md](features/001-v1/tasks/013%20-%20✅%20-%20website%20-%20authentication.md)
- 2026-11-30 20:56 · Task 013: decision, login on a separate page · [013 - ✅ - website - authentication.md](features/001-v1/tasks/013%20-%20✅%20-%20website%20-%20authentication.md)
- 2026-11-30 20:57 · Task 013: decision, back to the same page after login · [013 - ✅ - website - authentication.md](features/001-v1/tasks/013%20-%20✅%20-%20website%20-%20authentication.md)
- 2026-11-30 20:59 · Add rule: ask questions when a task is created, remove assumptions once decided
  Added to CLAUDE.md "## task documents": ask open questions at task creation, store answers as decisions,
  delete replaced assumptions (no strikethrough).
- 2026-11-30 21:00 · Task 013: remove old assumptions and struck-through questions · [013 - ✅ - website - authentication.md](features/001-v1/tasks/013%20-%20✅%20-%20website%20-%20authentication.md)
- 2026-11-30 21:07 · GET /api/events: add from / to date filter
  New query params `from` / `to` (`YYYY-MM-DD`, both included, invalid → ignored, replace `when`); tests and
  `api-reference.md` / `api-specs.md` updated.
- 2026-11-30 21:09 · Execute task 013: magic link login, Profile page, Mailpit · [013 - ✅ - website - authentication.md](features/001-v1/tasks/013%20-%20✅%20-%20website%20-%20authentication.md)
- 2026-11-30 21:39 · Create MCP tasks: introduction and plan, then build tasks 025–027 · [024 - 🔲 - MCP - introduction and plan.md](features/001-v1/tasks/024%20-%20🔲%20-%20MCP%20-%20introduction%20and%20plan.md)
- 2026-11-30 22:42 · Task 024: explain how to test and debug an MCP server with the MCP Inspector · [024 - 🔲 - MCP - introduction and plan.md](features/001-v1/tasks/024%20-%20🔲%20-%20MCP%20-%20introduction%20and%20plan.md)
- 2026-11-30 23:05 · Task 024: MCP decisions (open server, hosts, no past events, 10/50 results, language, Connect your AI page, Node 22.23) · [024 - 🔲 - MCP - introduction and plan.md](features/001-v1/tasks/024%20-%20🔲%20-%20MCP%20-%20introduction%20and%20plan.md)
- 2026-11-30 22:56 · Update CLAUDE.md: commit after a series of decisions / tasks
  Commit rule changed: one commit per finished series of decisions or task updates, not after every question.
- 2026-11-30 22:59 · Add the login / mail prod values to .env.prod
  New BETTER_AUTH_SECRET, Resend SMTP settings, prod URL in the git-ignored .env.prod; the Resend API key is still a placeholder.
- 2026-11-30 23:02 · Add DEV_LOGIN_EMAIL: pre-filled e-mail on the login form in dev
  Server-only env variable (env.ts, ignored unless APP_ENV=development), passed by the login page to the form as a prop.
- 2026-11-30 23:04 · Fix "Invalid origin" when logging in via the LAN address (dev)
  Better Auth trustedOrigins accepts the Mac's LAN address in dev; the list moved to src/lib/dev-hosts.ts (also used by next.config.ts).
- 2026-11-30 23:03 · Execute MCP tasks 025–027: /api/mcp with search_events, get_event, list_venues, rate limit, Connect your AI page · [025 - ✅ - MCP - search_events tool.md](features/001-v1/tasks/025%20-%20✅%20-%20MCP%20-%20search_events%20tool.md)
- 2026-11-30 23:15 · Task 013: add "How to log in locally (dev)" (Mailpit inbox, localhost vs LAN address) · [013 - ✅ - website - authentication.md](features/001-v1/tasks/013%20-%20✅%20-%20website%20-%20authentication.md)
- 2026-12-01 10:11 · Move the MCP documentation to mcp-documentation.md
  Endpoint reference (from api-reference.md) and developer docs (from mcp-specs.md) now in docs/mcp-documentation.md;
  both files point to it, CLAUDE.md lists it.
- 2026-12-01 10:13 · Remove the Next.js default icons, add later task "website default icon"
  Deleted src/app/favicon.ico and the unused starter SVGs in public/; [037 - ✅ - website - logo and site icon.md](features/001-v1/tasks/037%20-%20✅%20-%20website%20-%20logo%20and%20site%20icon.md)
- 2026-12-01 10:30 · Create task 029: play a short preview of the artist · (deleted 2026-12-11, replaced by task 035)
- 2026-12-01 10:27 · CLAUDE.md: unplanned tasks are named without a `LATER` prefix
  Rule changed: a planned task gets the next free number, an unplanned one is just `[task name].md`.
- 2026-12-01 10:35 · Rename the LATER tasks: drop the `LATER - ` prefix from the 8 unplanned task files
  Updated every link and mention (docs, specs, CLAUDE.md, code comments, this log).
- 2026-12-01 10:50 · Filter: add 25 results per page, the new default · [012 - ✅ - website - results per page.md](features/001-v1/tasks/012%20-%20✅%20-%20website%20-%20results%20per%20page.md)
- 2026-12-01 11:00 · Filter bar: items wrap onto a second line when they do not fit
  src/components/event-filters.tsx: the bar wraps at every width, dropdowns keep their natural width instead of shrinking.
- 2026-12-01 11:10 · CLAUDE.md: a changed decision is rewritten in place, the old one is not kept
  Added to "## task documents": no struck-through or "replaced" decisions; keep the info that still applies.
- 2026-12-01 11:08 · Task 028: decisions (seen per event, like / dislike per artist, will attend, "new events" filter, "Next" pop-up) · [028 - ✅ - website - like, dislike and interested.md](features/001-v1/tasks/028%20-%20✅%20-%20website%20-%20like,%20dislike%20and%20interested.md)
- 2026-12-01 11:17 · Execute task 028: seen, like / dislike artist, will attend, "new events" filter, "Next" pop-up · [028 - ✅ - website - like, dislike and interested.md](features/001-v1/tasks/028%20-%20✅%20-%20website%20-%20like,%20dislike%20and%20interested.md)
- 2026-12-01 11:37 · CLAUDE.md: every event list reuses the one EventCard component
  Checked: /events was already the only list and used EventCard; added "## components" to CLAUDE.md so future lists do too.
- 2026-12-01 11:38 · CLAUDE.md: mention the Mailpit URL for local emails
  Added to "## hosting": dev emails go to Mailpit, read them at http://localhost:8025.
- 2026-12-01 11:42 · Event card: "seen" and "will attend" on the same line
  In EventCard the two buttons were stacked in the right column; they now sit side by side in one row.
- 2026-12-01 11:50 · Event card: "seen" and "will attend" back one under another
  Reverted the previous change: the two buttons are stacked again in the right column, under the info button.
- 2026-12-01 11:57 · Event card: tap the thumbnail to open the info overlay
  The thumbnail opened the venue page; it now opens the event details overlay, like the info button.
- 2026-12-01 12:05 · Event card: tap anywhere opens the info overlay, "event link" button, thumbnail at the top
  The info button became "event link" (original event page); a tap on the card or its title opens the details.
- 2026-12-01 12:15 · CLAUDE.md: bump the build version in every commit
  New commit rule: `npm version patch --no-git-tag-version` before each commit (0.1.0 → 0.1.1 in this one).
- 2026-12-01 12:20 · Task 028: "will attend" becomes "interested" (heart toggle right of "seen", card and info view) · [028 - ✅ - website - like, dislike and interested.md](features/001-v1/tasks/028%20-%20✅%20-%20website%20-%20like,%20dislike%20and%20interested.md)
- 2026-12-01 12:35 · Task 028: "seen" becomes an eye icon (open / closed, hover text), heart left of it · [028 - ✅ - website - like, dislike and interested.md](features/001-v1/tasks/028%20-%20✅%20-%20website%20-%20like,%20dislike%20and%20interested.md)
- 2026-12-01 12:09 · Event card: a tap in the buttons column doesn't open the details
  A tap that misses play / event link / heart / eye no longer opens the overlay (`data-card-actions`).
- 2026-12-01 12:12 · Event card: wider heart / eye tap areas, heart on the left; disliking an artist marks the event as seen
  Heart and eye: +12px tap area towards the centre. Thumbs down on an artist also marks its event as seen.
- 2026-12-01 12:15 · Task 013: prod setup as a checklist (Resend, DNS, API key, Coolify, deploy) · [013 - ✅ - website - authentication.md](features/001-v1/tasks/013%20-%20✅%20-%20website%20-%20authentication.md)
- 2026-12-01 12:40 · Fix Coolify deploy: keep the empty public/ folder in git
  Removing the default icons left public/ empty, so git dropped it and the Dockerfile's COPY of public failed; added public/.gitkeep.
- 2026-12-01 12:55 · Build without env variables again: headers() before getAuth() in getSession
  getAuth() ran before await headers(), so prerendering /profile needed DATABASE_URL; new getSessionOrNull() for header/marks.
- 2026-12-01 12:45 · Footer: last update date on the credits line
  The "Events updated on …" date moved to the end of the credits line (after the version) in `site-footer.tsx`.
- 2026-12-01 12:57 · Task 013: sender on email.supertoaster.be, MAIL_FROM in Coolify, prod mail debugging · [013 - ✅ - website - authentication.md](features/001-v1/tasks/013%20-%20✅%20-%20website%20-%20authentication.md)
- 2026-12-01 13:00 · Task 013: MAIL_FROM existed in Coolify with the old domain · [013 - ✅ - website - authentication.md](features/001-v1/tasks/013%20-%20✅%20-%20website%20-%20authentication.md)
- 2026-12-01 13:14 · Task 019 done: browser check OK · [019 - ✅ - website - layout, footer and multilingual EN FR NL.md](features/001-v1/tasks/019%20-%20✅%20-%20website%20-%20layout,%20footer%20and%20multilingual%20EN%20FR%20NL.md)
- 2026-12-01 13:15 · Task 013: step D done, Coolify variables checked · [013 - ✅ - website - authentication.md](features/001-v1/tasks/013%20-%20✅%20-%20website%20-%20authentication.md)
- 2026-12-01 13:17 · Task 013 done: login mail tested in prod · [013 - ✅ - website - authentication.md](features/001-v1/tasks/013%20-%20✅%20-%20website%20-%20authentication.md)
- 2026-12-01 13:19 · Task 030: plan MCP venue and city recognition · [030 - 🔲 - MCP - venue and city recognition.md](features/001-v1/tasks/030%20-%20🔲%20-%20MCP%20-%20venue%20and%20city%20recognition.md)
- 2026-12-01 13:20 · Task 031: plan MCP event cards, decisions (MCP Apps, both tools, venue link, neutral look) · [031 - 🔲 - MCP - return format and event cards.md](features/001-v1/tasks/031%20-%20🔲%20-%20MCP%20-%20return%20format%20and%20event%20cards.md)
- 2026-12-01 13:32 · Add Next.js docs rule and react-best-practices skill
  CLAUDE.md: use the bundled docs in node_modules/next/dist/docs sparingly; installed vercel-react-best-practices in .claude/skills.
- 2026-12-01 13:36 · Task 032: code review against the React best practices skill · [032 - 🔲 - code - review.md](features/001-v1/tasks/032%20-%20🔲%20-%20code%20-%20review.md)
- 2026-12-01 13:38 · Task 031: package check, MCP Apps supported (ext-apps 2.0.4) · [031 - 🔲 - MCP - return format and event cards.md](features/001-v1/tasks/031%20-%20🔲%20-%20MCP%20-%20return%20format%20and%20event%20cards.md)
- 2026-12-01 13:52 · Task 033: plan the events list cache · [033 - 🔲 - website - cache the events list.md](features/001-v1/tasks/033%20-%20🔲%20-%20website%20-%20cache%20the%20events%20list.md)
- 2026-12-01 13:58 · Task 033: decisions (cacheLife hours, the import clears the cache) · [033 - 🔲 - website - cache the events list.md](features/001-v1/tasks/033%20-%20🔲%20-%20website%20-%20cache%20the%20events%20list.md)
- 2026-12-01 13:48 · Execute task 031: MCP event cards (MCP Apps) and format hints · [031 - 🔲 - MCP - return format and event cards.md](features/001-v1/tasks/031%20-%20🔲%20-%20MCP%20-%20return%20format%20and%20event%20cards.md)
- 2026-12-01 13:51 · Execute task 033: cache the events data between imports · [033 - 🔲 - website - cache the events list.md](features/001-v1/tasks/033%20-%20🔲%20-%20website%20-%20cache%20the%20events%20list.md)
- 2026-12-02 07:52 · Execute task 030: MCP venue and city recognition · [030 - 🔲 - MCP - venue and city recognition.md](features/001-v1/tasks/030%20-%20🔲%20-%20MCP%20-%20venue%20and%20city%20recognition.md)
- 2026-12-02 10:35 · Task 030: to-dos from the review · [030 - 🔲 - MCP - venue and city recognition.md](features/001-v1/tasks/030%20-%20🔲%20-%20MCP%20-%20venue%20and%20city%20recognition.md)
- 2026-12-02 10:40 · MCP docs: connect to localhost
  Added to `mcp-documentation.md`: Claude Code on localhost, a cloudflared tunnel for claude.ai, `mcp-remote` for Claude Desktop.
- 2026-12-02 10:45 · MCP: reminder to refresh the tool list in Claude after each update
  Big warning at the top of `mcp-documentation.md`, rule in CLAUDE.md (reminder at the end of each MCP task).
- 2026-12-02 10:46 · Site title: "Concerts in Belgium" instead of bel-events
  Top bar and browser tab; on phones the header buttons keep their size next to the longer title.
- 2026-12-02 11:12 · Project documentation: main tech stack
  Created `docs/project-documentation.md`: the tech stack, how each part is used, dev vs prod, commands, folders.
- 2026-12-02 12:54 · Project documentation: how Drizzle is used
  Expanded "PostgreSQL and Drizzle" in `docs/project-documentation.md`: schema, connection, queries, migrations, login.
- 2026-12-02 13:38 · Set up Matt Pocock's skills + order of use in CLAUDE.md
  Plugin installed for this project, config in `docs/agents/`, "# SKILLS" in CLAUDE.md (order, Superpowers overlap).
- 2026-12-02 20:13 · Task 034: visitor statistics with Umami (plan) · [034 - 🔲 - website - visitor statistics with Umami.md](features/001-v1/tasks/034%20-%20🔲%20-%20website%20-%20visitor%20statistics%20with%20Umami.md)
- 2026-12-02 20:19 · CLAUDE.md: every (new) feature records analytics events
  Added "# ANALYTICS" (Umami, `data-track` / `track()`, what is never sent); visitor statistics in `website-specs.md`.
- 2026-12-02 20:33 · Execute task 034: visitor statistics with Umami (built), task 033 prod check · [034 - 🔲 - website - visitor statistics with Umami.md](features/001-v1/tasks/034%20-%20🔲%20-%20website%20-%20visitor%20statistics%20with%20Umami.md) · [033 - 🔲 - website - cache the events list.md](features/001-v1/tasks/033%20-%20🔲%20-%20website%20-%20cache%20the%20events%20list.md)
- 2026-12-10 16:16 · Create task 035: preview artist music · [035 - ✅ - website - preview artist music.md](features/001-v1/tasks/035%20-%20✅%20-%20website%20-%20preview%20artist%20music.md)
- 2026-12-10 16:28 · Execute task 035: preview artist music (built) · [035 - ✅ - website - preview artist music.md](features/001-v1/tasks/035%20-%20✅%20-%20website%20-%20preview%20artist%20music.md)
- 2026-12-11 11:05 · Task 035: drop task 029, task 035 done · [035 - ✅ - website - preview artist music.md](features/001-v1/tasks/035%20-%20✅%20-%20website%20-%20preview%20artist%20music.md)
- 2026-12-11 11:40 · Task 035: Deezer player without consent step, pop-up 80% high, YouTube icon, marks in the pop-up · [035 - ✅ - website - preview artist music.md](features/001-v1/tasks/035%20-%20✅%20-%20website%20-%20preview%20artist%20music.md)
- 2026-12-11 12:10 · Events list shows all events by default (`?show=new` for the new ones)
  `DEFAULT_SHOW` from "new" to "all", "All events" first in the dropdown; task 028 decision 5 and website spec updated.
- 2026-12-11 11:38 · Rename documentation/ to docs/, ignore docs_ignored/
  Moved the folder with git mv, updated every `documentation/` path (CLAUDE.md, README, docs, code comments); `/docs_ignored` in .gitignore.
- 2026-12-11 13:00 · Task 035: event card + arrows in the preview pop-up; "Mark all events as seen" button instead of the Next pop-up · [035 - ✅ - website - preview artist music.md](features/001-v1/tasks/035%20-%20✅%20-%20website%20-%20preview%20artist%20music.md)
- 2026-12-11 13:30 · Task 028: "Mark all as seen / not seen" asks first, inverts once the page is seen, eye icon · [028 - ✅ - website - like, dislike and interested.md](features/001-v1/tasks/028%20-%20✅%20-%20website%20-%20like,%20dislike%20and%20interested.md)
- 2026-12-11 13:50 · Task 035: big ‹ › arrows outside the preview pop-up, no counter; "Mark all as seen" eye swapped · [035 - ✅ - website - preview artist music.md](features/001-v1/tasks/035%20-%20✅%20-%20website%20-%20preview%20artist%20music.md)
- 2026-12-11 14:30 · Task 035: preview on every event (tap on the card), arrows cross pages, "More info" button, heart + eye next to the title · [035 - ✅ - website - preview artist music.md](features/001-v1/tasks/035%20-%20✅%20-%20website%20-%20preview%20artist%20music.md)
- 2026-12-11 14:45 · Task 028: heart + eye right after the event title on the card · [028 - ✅ - website - like, dislike and interested.md](features/001-v1/tasks/028%20-%20✅%20-%20website%20-%20like,%20dislike%20and%20interested.md)
- 2026-12-11 15:00 · Task 028: smaller heart + eye lined up with the title, ⓘ icon for the details · [028 - ✅ - website - like, dislike and interested.md](features/001-v1/tasks/028%20-%20✅%20-%20website%20-%20like,%20dislike%20and%20interested.md)
- 2026-12-11 15:10 · Card: more space between the title and the heart, twice the space between the icons
  `ml-2 → ml-3` before the heart, `gap-2 → gap-4` between heart, eye and ⓘ (`event-card.tsx`).
- 2026-12-11 15:20 · Task 035: remove the "More info" button (the ⓘ icon stays) · [035 - ✅ - website - preview artist music.md](features/001-v1/tasks/035%20-%20✅%20-%20website%20-%20preview%20artist%20music.md)
- 2026-12-11 15:30 · Task 028: heart + eye right after the title in the event details too · [028 - ✅ - website - like, dislike and interested.md](features/001-v1/tasks/028%20-%20✅%20-%20website%20-%20like,%20dislike%20and%20interested.md)
- 2026-12-11 15:45 · Task 028: card: heart after the title, eye + ⓘ under "Event link" · [028 - ✅ - website - like, dislike and interested.md](features/001-v1/tasks/028%20-%20✅%20-%20website%20-%20like,%20dislike%20and%20interested.md)
- 2026-12-11 16:40 · Create task 036: shadcn filters with icons (decisions) · [036 - ✅ - website - shadcn filters with icons.md](features/001-v1/tasks/036%20-%20✅%20-%20website%20-%20shadcn%20filters%20with%20icons.md)
- 2026-12-11 17:30 · Execute task 036: shadcn/ui controls, lucide icons, icons in the "show" dropdown · [036 - ✅ - website - shadcn filters with icons.md](features/001-v1/tasks/036%20-%20✅%20-%20website%20-%20shadcn%20filters%20with%20icons.md)
- 2026-12-11 18:00 · Category names with a capital letter, site title following the category filter
  "Events in Belgium" / "Concerts in Belgium"… in the top bar and the tab (`src/lib/site-title.ts`, `site-title.tsx`); website spec updated.
- 2026-12-11 18:20 · Site title translated (FR / NL)
  "Concerts en Belgique", "Concerten in België"… in the top bar and the tab (`translations/*.json`, `siteTitle`); website spec updated.
- 2026-12-11 18:45 · Task 037: ticket logo (tab icon, top bar), brand colour #0E7C78 · [037 - ✅ - website - logo and site icon.md](features/001-v1/tasks/037%20-%20✅%20-%20website%20-%20logo%20and%20site%20icon.md)
- 2026-12-11 19:00 · Filter bar: dropdowns on line 1 ("All events" first), search + results on line 2, "25 results"
  Per-page options renamed "25 results" / "25 résultats" / "25 resultaten", "All results"; website spec updated.
- 2026-12-11 19:20 · Card: bigger thumbs, eye + ⓘ aligned under "Event link", more padding
  Thumbs 20 px in 36 px buttons; eye / ⓘ under the link's left / right end; card padding 12 → 16 px.
- 2026-12-11 13:58 · Card: eye + ⓘ closer together
  Under "Event link", the two icons are centred with a small gap instead of pushed to both ends.
- 2026-12-11 13:58 · Card: smaller thumbs, a little more space between eye + ⓘ
  Thumbs 16 px in 32 px buttons (were 20 / 36); eye / ⓘ gap 12 → 20 px.
- 2026-12-11 13:59 · Thumbs up / down closer together
  No gap between the two thumb buttons, the 👎 pulled 4 px left (icons 20 → 12 px apart).
- 2026-12-11 13:59 · Thumbs up / down: a little more space
  The 👎 no longer pulled left: icons 12 → 16 px apart.
- 2026-12-11 14:00 · Thumbs: smaller round buttons
  Thumb buttons 32 → 28 px (icons stay 16 px, still 16 px apart).
- 2026-12-11 14:00 · Card: thumbnail against the top, bottom and left borders
  The thumbnail fills the card's full height (96 px wide), no padding around it; left corners rounded with the card.
- 2026-12-11 14:00 · Card: wider thumbnail
  Thumbnail 96 → 128 px wide.
- 2026-12-11 14:02 · Card: portrait thumbnails no longer make the card taller
  The image is absolute inside its box: it fills the card's height without setting it.
- 2026-12-11 14:05 · Commits authored with the GitHub noreply address
  Repo user.email = the noreply address; the 26 unpushed commits rewritten with it (push was blocked by GH007).
- 2026-12-11 14:30 · Spec Kit skills replace the Matt Pocock skills
  Plugin off, docs/agents/ and spec-driven-development.md removed; CLAUDE.md "# SKILLS" points to project-methodology.md.
- 2026-12-11 15:00 · Methodology: one folder per feature
  project-methodology.md: docs/features/NNN-name/ (briefing, specs, tasks), docs/features.md index, numbers from 038.
- 2026-12-11 15:20 · Old specs and tasks moved into feature 001-v1 · [001-v1](features/001-v1/)
  docs/specs/ and docs/tasks/ → docs/features/001-v1/; log now docs/tasks-log.md; docs/features.md index; next feature 002.
- 2026-12-11 15:35 · Feature 001: specs.md and tasks.md index the old specs and tasks · [001-v1](features/001-v1/)
- 2026-12-11 15:50 · api-endpoints.md renamed to api-reference.md, with who uses the API
  Every link updated; new section "Who uses the API" (caller of each endpoint and why it goes over HTTP).
- 2026-12-11 16:05 · Deleted docs removed, broken links dropped
  artist-audio-previews.md, project-specs.md, dump-notes.md, events-api.paw gone; links to them dropped (task 035, specs, code comments, Bruno idea).
- 2026-12-11 16:20 · project-documentation.md is the one place for the stack, with an update rule
  CLAUDE.md "# TECH" keeps only the rules and points to it; repo URL, Coolify version and mobile app moved there.
- 2026-12-11 16:40 · Prepare the repo for going public: MIT license, README
  LICENSE (MIT) + "license" in package.json, README rewritten for visitors; history scanned for private info.
- 2026-12-11 17:00 · Remove private info from the git history
  git filter-branch: dump-notes.md and events-api.paw dropped from every commit, VPS hostname replaced by <vps-host>.
- 2026-12-11 15:47 · Revert: Rotate EVENTS_FETCH_TOKEN
  Rotation cancelled: its log entry removed; the old token values were overwritten in the env files (no backup).
- 2026-12-11 17:15 · Rules for lightweight Docker images
  docs/docker-images.md: alpine, multi-stage, standalone, .dockerignore, size check (~350 MB); linked from CLAUDE.md.
- 2026-12-11 15:54 · Rewrite the commit e-mail to the GitHub noreply address
  git filter-branch on main: author and committer personal e-mail → GitHub noreply address (189 commits, files unchanged).
- 2026-12-11 17:15 · Clean the local repo before the new GitHub repo
  Backup branches deleted (old e-mail, nothing unique), origin remote removed, old objects purged (gc).
- 2026-12-11 17:25 · New GitHub repo: louisdedecker/events-site
  Remote origin set to git@github.com:louisdedecker/events-site.git (SSH); repo URL updated in project-documentation.md and task 008.
- 2026-12-11 17:40 · GET /api/events behind a Bearer token (EVENTS_API_TOKEN)
  401 without the token; own variable in .env.example (empty) / .env.local; Cache-Control private; docs and spec updated.
- 2026-12-11 18:00 · Apply docker-images.md to the Dockerfile
  .dockerignore + docs_ignored, secrets…; only migrate.mjs copied; `exec node`; shadcn to devDependencies; fix: GET /api/events
  read EVENTS_API_TOKEN before the request, so `next build` failed without it.
- 2026-12-11 18:10 · README: Mailpit explained
  Mailpit added to the setup steps, with a short section (what it is, inbox URL, SMTP settings).
- 2026-12-11 18:30 · Fix: marks still shown after logging out
  The taps store outlived the logout (Next keeps hidden pages alive); it now belongs to one user (<MarksOwner>) and resets.
- 2026-12-11 18:40 · Login link page: "Welcome" and what logging in unlocks
  verifyTitle → Welcome / Bienvenue / Welkom; verifyIntro lists the personal features (EN / FR / NL).
- 2026-12-11 18:50 · Card: wider thumbnail
  EventCard thumbnail 128 → 160 px wide (w-32 → w-40).
- 2026-12-11 19:00 · Card: ⓘ before the "seen" eye
  Under the event link, ⓘ (details) now comes first, then the eye.
- 2026-12-11 19:20 · Doc files renamed to kebab-case, naming rule in CLAUDE.md
  project_methodology → project-methodology, tasks_log → tasks-log, api.specs → api-reference; every link updated.
- 2026-12-11 19:30 · CLAUDE.md: .md files are named in kebab-case
  New "## File names" rule under "# MD styling".
- 2026-12-11 19:35 · CLAUDE.md: naming rule only under MD styling
  The "# Documentation" bullet merged into "## File names" (also covers the folders in docs/).
- 2026-12-11 19:50 · Step skills adapted to the feature folders
  The five step skills: feature folder paths, features.md status, version bump + log, analytics, one question per message, no E2E.
- 2026-12-11 20:00 · Step skills renamed with the sdd- prefix
  briefing-to-specs, specs-to-tasks, cross-check-tasks, implement-task(s) → sdd-…; CLAUDE.md, methodology and skills updated.
- 2026-12-11 20:15 · New skill sdd-new-feature (step 1)
  Asks the name and an explanation, creates docs/features/NNN-name/briefing.md and the features.md line.
- 2026-12-11 20:30 · sdd-new-feature: brainstorm first (yes / no)
  After the name it asks whether to brainstorm; the explanation is the input either way, the brainstorm's result goes into briefing.md.
- 2026-12-11 20:45 · Superpowers plugin enabled in the project settings
  .claude/settings.json: enabledPlugins superpowers@claude-plugins-official; noted in project-methodology.md.
- 2026-12-11 17:05 · Feature 002: new feature, responsive design · [002-responsive-design](features/002-responsive-design/)
- 2026-12-11 17:04 · Feature 002: "Show" dropdown icon colours added to the briefing · [002-responsive-design](features/002-responsive-design/)
- 2026-12-11 21:10 · sdd-briefing-to-specs: always ask which feature
  When no feature is named, the skill now asks first (lists the features at briefing / specs 🔲), never picks one silently.
- 2026-12-11 21:15 · sdd-briefing-to-specs: suggest the latest brainstormed feature without specs
  When it asks which feature, it suggests the highest-numbered one with a brainstorm in its briefing and no specs.md.
- 2026-12-11 21:25 · Version bump only when the app changes
  CLAUDE.md, methodology and sdd- skills: no `npm version patch` for commits that only touch docs, skills or the log.
- 2026-12-11 17:12 · Feature 002: specs from briefing · [002-responsive-design](features/002-responsive-design/)
- 2026-12-11 17:13 · sdd-specs-to-tasks: always ask which feature
  When none is named, it asks first and suggests the highest-numbered feature with briefing.md and specs.md but no tasks.md.
- 2026-12-11 21:40 · sdd-implement-task(s): always ask which feature
  Both ask first, suggesting the latest feature with open tasks; implement-tasks defaults to all open tasks with STOPs at the end, confirmed first.
- 2026-12-11 17:19 · Feature 002: tasks from specs · [002-responsive-design](features/002-responsive-design/)
- 2026-12-11 17:24 · Feature 002 task 1: the Back gesture closes the preview · [002-responsive-design](features/002-responsive-design/)
- 2026-12-11 17:47 · Feature 002 task 1: STOP checked · [002-responsive-design](features/002-responsive-design/)
- 2026-12-11 17:57 · Feature 002 task 2: the event card on a phone · [002-responsive-design](features/002-responsive-design/)
- 2026-12-11 18:00 · Feature 002 task 3: the event details full screen on a phone · [002-responsive-design](features/002-responsive-design/)
- 2026-12-11 18:07 · Feature 002 task 4: the artist preview full screen on a phone, with its bottom bar · [002-responsive-design](features/002-responsive-design/)
- 2026-12-11 18:09 · Feature 002 task 5: swipe between events in the preview · [002-responsive-design](features/002-responsive-design/)
- 2026-12-11 18:11 · Feature 002 task 6: the "Show" dropdown's icons in colour · [002-responsive-design](features/002-responsive-design/)
- 2026-12-11 18:21 · Feature 002 task 7: the filters on a phone: search + Filters panel · [002-responsive-design](features/002-responsive-design/)
- 2026-12-11 18:54 · Feature 002 task 8: the other screens at 375 px · [002-responsive-design](features/002-responsive-design/)
- 2026-12-12 14:25 · Create docs/specs.md: authentication
  Wrote down how login works today (magic link flow, sessions, log out) and the libraries it uses.
- 2026-12-13 09:18 · Full-screen pop-ups and swipe only in a phone's browser, no focus ring around the preview · [002-responsive-design](features/002-responsive-design/)
- 2026-12-14 08:55 · Card on a phone: button line under the image, full width, 👁 ⓘ on the right · [002-responsive-design](features/002-responsive-design/)
- 2026-12-14 08:57 · Card on a phone: button line order 👁 ⓘ Link Preview · [002-responsive-design](features/002-responsive-design/)
- 2026-12-14 20:54 · Preview on a phone: the event card scrolls with the songs · [002-responsive-design](features/002-responsive-design/)
- 2026-12-14 21:00 · Card: thumbs touch each other on a phone, smaller ▶ in the Preview button · [002-responsive-design](features/002-responsive-design/)
- 2026-12-14 21:00 · Card: thumbs touch each other on a computer too · [002-responsive-design](features/002-responsive-design/)
- 2026-12-14 21:01 · Card on a phone: Preview button the same size as on a computer · [002-responsive-design](features/002-responsive-design/)
- 2026-12-14 21:04 · Fix the "unstable value new Date()" error on the pages that read the session
  The session check now waits for a real visitor (`connection()` in `src/lib/login/session.ts`), so a prefetch no longer reads the clock.
- 2026-12-14 21:12 · Light / dark theme button in the top bar, the profile button becomes an icon
  The site follows the device until the visitor taps the button; the choice is kept in the browser. Log in is an icon too on a phone.
- 2026-12-15 08:35 · Phone feedback: Filters panel, seen cards, dark grey text, sold out dot, duplicate events · [002-responsive-design](features/002-responsive-design/)
- 2026-12-16 09:15 · Phone feedback 2: no event details, teal date line with price and SOLD OUT, concert title as artist, search on artist / venue / city / tags, preview counter and progress, Filters panel order · [002-responsive-design](features/002-responsive-design/)
- 2026-12-16 10:30 · Phone feedback 3: wider Preview button, description on 3 lines, tag filter, tags in the preview link to their events · [002-responsive-design](features/002-responsive-design/)
- 2026-12-16 11:15 · Phone feedback 4: tags on every card, YouTube and Spotify icons in the preview · [002-responsive-design](features/002-responsive-design/)
- 2026-12-16 11:30 · Bigger YouTube and Spotify icons in the preview
  24 / 28 px tall (were 16 / 20) in 40 px tap areas.
- 2026-12-16 11:50 · Phone feedback 5: Filters panel with short show buttons, "Show N results", tags of the filtered events · [002-responsive-design](features/002-responsive-design/)
- 2026-12-16 12:30 · Phone feedback 6: "seen" as the image's corner, tag dropdown in the Filters panel, bigger YouTube and Spotify logos · [002-responsive-design](features/002-responsive-design/)
- 2026-12-16 12:50 · Preview on a computer: YouTube and Spotify logos in a bar under the card
  On a phone they stay in the card's button line; one shared MusicLinks component.
- 2026-12-16 13:15 · Phone feedback 7: preview card's button line on every screen, "Mark all as new", "New" in the show filter · [002-responsive-design](features/002-responsive-design/)
- 2026-12-17 09:00 · Phone feedback 8: "new" as a cut corner in the background colour, at most 2 tags in the preview on a phone · [002-responsive-design](features/002-responsive-design/)
- 2026-12-17 16:40 · Feature 003: new feature, feedback and admin · [003-feedback-and-admin](features/003-feedback-and-admin/)
- 2026-12-17 16:45 · Feature 003: specs from briefing · [003-feedback-and-admin](features/003-feedback-and-admin/)
- 2026-12-17 16:48 · Feature 003: tasks from specs · [003-feedback-and-admin](features/003-feedback-and-admin/)
- 2026-12-17 16:50 · Feature 003 task 1: the messages table and its logic · [003-feedback-and-admin](features/003-feedback-and-admin/)
- 2026-12-17 16:56 · Feature 003 task 2: the feedback page and the footer link · [003-feedback-and-admin](features/003-feedback-and-admin/)
- 2026-12-17 17:03 · Feature 003 task 3: admin login · [003-feedback-and-admin](features/003-feedback-and-admin/)
- 2026-12-17 17:07 · Feature 003 task 4: admin messages page · [003-feedback-and-admin](features/003-feedback-and-admin/)
- 2026-12-17 17:20 · Feature 003: agent time · [003-feedback-and-admin](features/003-feedback-and-admin/)
- 2026-12-19 11:20 · Fix: seen events came back as new after an import
  An event now keeps its id when its id in the scrape file changes (other language, renamed page): table `event_source_ids`.
- 2026-12-19 11:35 · Preview: Deezer plays the first song by itself
  `autoplay=1` on Deezer's widget, when the pop-up opens and after ‹ ›. The iTunes clips still wait for a tap.
- 2026-12-19 12:00 · Feature 004: your artists (profile list, filter) · [004-your-artists](features/004-your-artists/)
- 2026-12-20 13:45 · Filter bar: venues before categories
  The venue dropdown now comes right after "All events" on a computer; the phone's Filters panel already had this order.
- 2026-12-20 13:47 · Your artists: plain vertical list · [004-your-artists](features/004-your-artists/)
- 2026-12-20 14:01 · Feature 004: decisions after the build (one liked / disliked list) · [004-your-artists](features/004-your-artists/)
  Also decided: "seen" covers every date of a show, iTunes clips autoplay; backlog: genres per artist. No code yet.
- 2026-12-20 14:06 · Feature 004: briefing validated · [004-your-artists](features/004-your-artists/)
- 2026-12-20 14:09 · Seen covers every date of a show, iTunes clips autoplay
  Same venue + exact same title = one show (also dates added later, at the import); the first iTunes clip plays alone.
- 2026-12-20 14:11 · Feature 005: new feature, MCP authentication · [005-mcp-authentication](features/005-mcp-authentication/)
- 2026-12-20 14:20 · Feature 004: specs and tasks for the liked / disliked lists · [004-your-artists](features/004-your-artists/)
- 2026-12-20 14:26 · Feature 004 task 3: one liked / disliked state per artist (data and logic) · [004-your-artists](features/004-your-artists/)
- 2026-12-20 14:32 · Feature 004 task 4: liked and disliked lists in the profile, filter · [004-your-artists](features/004-your-artists/)
- 2026-12-20 14:32 · Feature 004: agent time · [004-your-artists](features/004-your-artists/)
- 2026-12-20 14:43 · Feature 004: answers to the questions, task 5 · [004-your-artists](features/004-your-artists/)
- 2026-12-20 14:45 · New feature skill: a feature that touches legal updates the legal / about page
  The briefing gets a "Legal:" note when the feature changes what the site does, stores or sends to outside services.
- 2026-12-20 14:46 · Feature 005: decisions (OAuth for Claude and ChatGPT, likes as on the site) · [005-mcp-authentication](features/005-mcp-authentication/)
- 2026-12-20 14:48 · Feature 004 task 5: a thumb down marks all the artist's events seen, limit message, link to the matching list · [004-your-artists](features/004-your-artists/)
- 2026-12-20 14:49 · Feature 005: briefing validated · [005-mcp-authentication](features/005-mcp-authentication/)
- 2026-12-20 14:50 · SDD skills: every new feature adds Umami events
  The briefing always gets an "Analytics:" note (`sdd-new-feature`), and the spec a Must for it (`sdd-briefing-to-specs`).
- 2026-12-20 14:51 · Feature 004: an event with a liked artist stays new, task 6 · [004-your-artists](features/004-your-artists/)
- 2026-12-20 14:52 · Feature 004 task 6: disliking an artist leaves the events with a liked artist new · [004-your-artists](features/004-your-artists/)
- 2026-12-20 14:55 · Feature 004: a dislike no longer marks events as seen, task 7 · [004-your-artists](features/004-your-artists/)
- 2026-12-20 14:56 · CLAUDE.md: analytics events must stay anonymous
  Checked in Umami's source (v3.5.0): no IP stored, but event data is kept as sent; the rules list what is never sent.
- 2026-12-20 14:57 · Feature 004 task 7: a dislike no longer marks events as seen · [004-your-artists](features/004-your-artists/)
- 2026-12-20 14:57 · Feature 004: the events you like first, task 8 · [004-your-artists](features/004-your-artists/)
- 2026-12-20 14:59 · Analytics: events are kept anonymous in code
  `track()` drops unknown fields and removes e-mail addresses (also in searches); a test fails on `umami.identify()`.
- 2026-12-20 15:01 · SDD skills: HTML wireframes for the screens of a feature
  Added the `html-wireframe` skill; one clickable page per feature, with a screenshot of each screen in the briefing and the spec.
- 2026-12-20 15:01 · Feature 004 task 8: the events you like first · [004-your-artists](features/004-your-artists/)
- 2026-12-20 15:02 · Feature 004: agent time of task 8 · [004-your-artists](features/004-your-artists/)
- 2026-12-20 15:03 · CLAUDE.md: questions are asked interactively
  New "# QUESTIONS" section: every question goes through the AskUserQuestion dialog, not plain chat text.
- 2026-12-20 15:05 · Feature 004: a tap on a tag keeps the chosen order · [004-your-artists](features/004-your-artists/)
- 2026-12-20 15:09 · Feature 004: ask before moving an artist, task 9 · [004-your-artists](features/004-your-artists/)
- 2026-12-20 15:12 · Feature 004 task 9: ask before moving an artist to the other list · [004-your-artists](features/004-your-artists/)
- 2026-12-20 15:13 · Feature 004: the order left of the search · [004-your-artists](features/004-your-artists/)
- 2026-12-20 15:15 · Feature 005: wireframes of the 9 screens, validated · [005-mcp-authentication](features/005-mcp-authentication/)
- 2026-12-20 15:17 · Feature 005: the chat's event cards match the site's cell and preview · [005-mcp-authentication](features/005-mcp-authentication/)
- 2026-12-20 15:55 · Feature 004 done: "Nothing added." message, checks OK · [004-your-artists](features/004-your-artists/)
- 2026-12-20 16:07 · Feature 005: the site and the chat share their card components · [005-mcp-authentication](features/005-mcp-authentication/)
- 2026-12-20 16:09 · Feature 006: new feature, legal / about page · [006-legal-about-page](features/006-legal-about-page/)
- 2026-12-20 16:10 · Feature 006: wireframe validated · [006-legal-about-page](features/006-legal-about-page/)
- 2026-12-20 16:12 · Feature 005: seen, order and list length in the chat decided · [005-mcp-authentication](features/005-mcp-authentication/)
- 2026-12-20 16:19 · Feature 005: specs and tasks, cross-checked · [005-mcp-authentication](features/005-mcp-authentication/)
- 2026-12-20 16:25 · Feature 005 task 1: the OAuth server · [005-mcp-authentication](features/005-mcp-authentication/)
- 2026-12-20 16:41 · Feature 005 task 2: log in and allow · [005-mcp-authentication](features/005-mcp-authentication/)
- 2026-12-20 16:48 · Feature 005 task 3: the MCP knows who asks · [005-mcp-authentication](features/005-mcp-authentication/)
- 2026-12-20 16:51 · Feature 005 task 4: the personal tools · [005-mcp-authentication](features/005-mcp-authentication/)
- 2026-12-20 17:03 · Feature 005 task 5: the site's card split in look and actions · [005-mcp-authentication](features/005-mcp-authentication/)
- 2026-12-20 17:12 · Feature 005 task 6: the event cells in the chat · [005-mcp-authentication](features/005-mcp-authentication/)
- 2026-12-20 17:25 · Feature 005 task 7: the preview in the chat · [005-mcp-authentication](features/005-mcp-authentication/)
- 2026-12-20 17:29 · Feature 005 task 8: connected AI apps on the profile · [005-mcp-authentication](features/005-mcp-authentication/)
- 2026-12-20 17:33 · Feature 005 task 9: "Connect your AI" and the documentation · [005-mcp-authentication](features/005-mcp-authentication/)
- 2026-12-20 17:47 · Feature 005 task 1: fix the build without secrets · [005-mcp-authentication](features/005-mcp-authentication/)
- 2026-12-20 20:28 · Feature 005: answers on the apps, the Allow page and the legal page · [005-mcp-authentication](features/005-mcp-authentication/)
- 2026-12-20 20:29 · Feature 007: new feature, backup DB: briefing, specs, tasks · [007-backup-db](features/007-backup-db/)
- 2026-12-20 20:31 · Feature 005 task 8: allow again after 30 days, app address in the list · [005-mcp-authentication](features/005-mcp-authentication/)
- 2026-12-20 20:32 · Feature 005: agent time · [005-mcp-authentication](features/005-mcp-authentication/)
- 2026-12-20 20:33 · Feature 005 task 3: fix a test that failed now and then · [005-mcp-authentication](features/005-mcp-authentication/)
- 2026-12-20 20:39 · Feature 007: specs and tasks approved, order decided · [007-backup-db](features/007-backup-db/)
- 2026-12-20 20:40 · Feature 007 task 1: backups documented · [007-backup-db](features/007-backup-db/)
- 2026-12-20 20:42 · Feature 007 task 2: what to do when the alert e-mail arrives · [007-backup-db](features/007-backup-db/)
- 2026-12-20 20:45 · Feature 007 task 3: npm run db:pull, the prod database on the Mac · [007-backup-db](features/007-backup-db/)
- 2026-12-20 21:07 · Feature 007 task 4: restore procedure, three cases · [007-backup-db](features/007-backup-db/)
- 2026-12-20 21:08 · Feature 007 task 5: legal text about the backups, in feature 006's briefing · [007-backup-db](features/007-backup-db/)
- 2026-12-20 21:08 · Feature 007: agent time · [007-backup-db](features/007-backup-db/)
- 2026-12-21 00:11 · Feature 007 task 1: R2 bucket created, how to add it in Coolify · [007-backup-db](features/007-backup-db/)
- 2026-12-21 00:29 · Feature 007 task 1: guides for the R2 token and Coolify's storage form · [007-backup-db](features/007-backup-db/)
- 2026-12-21 00:38 · Feature 007 task 1: R2 storage and nightly schedule set up in Coolify · [007-backup-db](features/007-backup-db/)
- 2026-12-21 00:43 · Feature 007 task 1: first backups checked on the VPS and R2 · [007-backup-db](features/007-backup-db/)
- 2026-12-21 00:54 · Feature 007 task 3: db:pull finished (prod database postgres, import from a file) · [007-backup-db](features/007-backup-db/)
- 2026-12-21 00:58 · Feature 007 task 1: backups switched on, "to do" markers removed · [007-backup-db](features/007-backup-db/)
- 2026-12-21 00:58 · Feature 007 task 3: STOP checked (db:pull from the VPS) · [007-backup-db](features/007-backup-db/)
- 2026-12-21 01:09 · Feature 007 task 2: alert e-mail set up, test mail received · [007-backup-db](features/007-backup-db/)
- 2026-12-21 01:10 · Feature 007 task 4: guides for the Umami and Coolify backups · [007-backup-db](features/007-backup-db/)
- 2026-12-21 01:13 · Feature 007 task 4: Umami's database name checked · [007-backup-db](features/007-backup-db/)
- 2026-12-21 01:15 · Feature 007 task 4: Umami's database backed up · [007-backup-db](features/007-backup-db/)
- 2026-12-21 01:20 · Feature 007 task 4: Coolify's own backup and APP_KEY saved · [007-backup-db](features/007-backup-db/)
- 2026-12-21 12:06 · Features 002 and 005: answers to the open questions · [005-mcp-authentication](features/005-mcp-authentication/), [002-responsive-design](features/002-responsive-design/)
- 2026-12-21 12:07 · Feature 007 task 4: Umami and Coolify backups in the bucket · [007-backup-db](features/007-backup-db/)
- 2026-12-21 12:08 · Feature 005: chat cells take the AI app's background, Tailwind packages declared · [005-mcp-authentication](features/005-mcp-authentication/)
- 2026-12-21 12:49 · Feature 008: new feature, settings and suggestions (briefing, specs, tasks) · [008-settings-and-suggestions](features/008-settings-and-suggestions/)
- 2026-12-21 13:34 · Feature 008: answers to the open questions · [008-settings-and-suggestions](features/008-settings-and-suggestions/)
- 2026-12-21 13:35 · sdd-implement-tasks: STOP steps always tested at the end
  The skill no longer asks when to test the STOPs nor pauses at a task's STOP; the methodology's table says so too.
- 2026-12-21 13:43 · Feature 008 task 1: autoplay on phones (iTunes clips primed by the tap, Deezer waits for a tap) · [008-settings-and-suggestions](features/008-settings-and-suggestions/)
- 2026-12-21 13:58 · Feature 008 task 2: settings with tabs (Profile, Your artists, Your venues soon; old artists link redirected) · [008-settings-and-suggestions](features/008-settings-and-suggestions/)
- 2026-12-21 13:50 · Feature 008 task 3: Connect to AI tab (connected AI apps and the link to Connect your AI) · [008-settings-and-suggestions](features/008-settings-and-suggestions/)
- 2026-12-21 13:54 · Feature 008 task 4: suggestion form with choices ("Suggest:" a venue, a bug fix, something else; fields per choice) · [008-settings-and-suggestions](features/008-settings-and-suggestions/)
- 2026-12-21 13:55 · Feature 008 task 5: spec status and wrap-up (website spec's Status and pages, settings-tab in task 034's table) · [008-settings-and-suggestions](features/008-settings-and-suggestions/)
- 2026-12-21 14:04 · Feature 008 task 1: STOP checked · [008-settings-and-suggestions](features/008-settings-and-suggestions/)
- 2026-12-21 14:08 · Feature 008 task 2: fix the × under the scroll bar of the artists list · [008-settings-and-suggestions](features/008-settings-and-suggestions/)
- 2026-12-21 14:30 · Deep research: concert halls and locations in Belgium
  12 verified venues (city, capacity, biggest first) in docs_ignored/research/locations.md (ignored by git); gaps listed.
- 2026-12-21 14:13 · Feature 008 task 2: STOP checked · [008-settings-and-suggestions](features/008-settings-and-suggestions/)
- 2026-12-21 14:45 · Deep research: concert halls in Belgium, second pass
  12 more verified venues (festival sites, Trixxo Arena, Antwerp/Ghent halls, Reflektor): 24 in total, gaps listed.
- 2026-12-21 14:40 · Feature 008 task 3: STOP checked · [008-settings-and-suggestions](features/008-settings-and-suggestions/)
- 2026-12-21 15:00 · Deep research: concert halls in Belgium, third pass (smaller venues, in-app marks)
  6 more verified venues (30 in total) and an "In app" column marking the 10 venues already in the database.
- 2026-12-21 15:10 · Locations research: all venues in one list, festival sites in their own table
  Venues without a verified capacity added at the end of the list ("unknown"); festival sites moved to a second table.
- 2026-12-21 16:05 · Locations research: scraping attempts for Flagey and De Vooruit
  New "Scraping attempts" table: Flagey waits for a key or client id, VIERNULVIER blocked by Bunny Shield (HTTP 403).
- 2026-12-21 16:40 · Locations research: other research merged, website and agenda URLs, official capacities
  French research added (unverified); site + agenda URL for 56 venues; 18 capacities from the venues' own sites.
- 2026-12-21 17:10 · Locations research: website and agenda links for every venue
  Links for the 37 venues left and better stadium pages; capacities from Halles de Schaerbeek, Le Delta, Grand Manège.
