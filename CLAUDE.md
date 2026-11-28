# Foreword
The purpose of this project is for me to learn and observe what you do 
I'm not fluent with next.js/postgresql, so whenever i ask you to perform a big task you'll create a document inside ./documentation/tasks in which you'll put a highlevel overview of what you're going to do, then go a little more indepth (with sample code?) of the implementation so I as a developer can learn from the process

# tasks

## task documents
- stored in `documentation/tasks/`
- planned tasks are named with an incremental 5-digit number, no dates: `00001 - [task name].md`, `00002 - [task name].md`, …
  - a new planned task takes the highest existing number + 1
  - refer to another task by its number: "task 00003"
- tasks not planned yet (for later) do **not** use the incremental number system: `LATER - [task name].md`
  - when a later task gets planned, rename it with the next free number and drop `LATER`
- `00001 - REST API - overview.md` lists the REST API tasks in order of work, and the later tasks

## task log
- whenever I ask Claude Code to perform a task, it adds **one entry** to `documentation/tasks/tasks_log.md`
  (newest at the bottom):
  - timestamp (`yyyy-mm-dd hh:mm`) and task title
  - a link to the task `.md` file when there is one
  - when there is no task `.md` file: a short explanation of what was done, **2 lines max**
- format (example entries):
  ```
  - 2026-11-28 00:40 · Rename task files to incremental numbers · [00001 - REST API - overview.md](00001%20-%20REST%20API%20-%20overview.md)
  - 2026-11-28 00:45 · Add task log rule to CLAUDE.md
    Added the "# tasks" section to CLAUDE.md and created this log file.
  ```

read documentation /Users/louisdedecker/Documents/development/projects/20260611 scraper - events - api/documentation/events-documentation

## commit after each task
- when a task I asked for is finished (and its `tasks_log.md` entry is written), Claude Code **commits** it
- commit message = the task title, the same text as in the log entry (e.g. `Execute task 00003 part C: Drizzle connected`)
- one commit per task, with only that task's changes (`git add` the task's files, not unrelated work in progress)
- commit on the current branch; **don't push** unless I ask
- never commit secrets: `.env.local` and other `.env*` files stay ignored (only `.env.example` is committed)

# documentation
- `documentation/tasks/`: task documents (plans, the *why* and *how we built it*) and `tasks_log.md`, see "# tasks"
- `documentation/database/`: reference documents about the PostgreSQL database, describing it **as it is now**
  - `README.md`: index of the folder + quick facts (dev vs prod, names, ports)
  - `local-database.md`: the dev database in Docker (ports, commands, DBeaver, reset, troubleshooting)
  - `schema.md`: table structure (deliverable of task 00004)
  - any new database-related reference doc goes in this folder and gets a line in its `README.md`
  - when the database changes (setup, ports, names, tables), update these documents in the same task
- `documentation/api-endpoints.md`: reference of every API endpoint, describing them **as they are now**
  - every time Claude Code creates or changes an API endpoint, it documents it in this file **in the same task**
  - per endpoint:
    - method + path (e.g. `GET /api/events`) and the route file (`src/app/api/.../route.ts`)
    - short description of what it does
    - auth (none, or `Authorization: Bearer …` with the env variable it checks)
    - params: query / path / body parameters, with type, required or optional, default and allowed values
    - response: status codes and the JSON shape (with a short example)
    - a `curl` example, for dev (`http://localhost:3000`) and, when relevant, with the auth header
  - when an endpoint is removed, remove it from this file too

# About this project

## Name
Working name: **bel-events** (2026-11-28; the final name is still open, see `documentation/tasks/LATER - project name.md`).
Infrastructure names: Coolify project `bel-events`, resources `bel-events-db` / `bel-events-app`, `package.json` name
`bel-events`; PostgreSQL database and user `bel_events` (underscore: a dash would need quotes in SQL).
Table names, `/api/events` and `EVENTS_*` variables keep their names.

This project has multiple parts

## REST api
Decisions D1–D6 agreed on 2026-11-28; task order in `documentation/tasks/00001 - REST API - overview.md`.

- tech (D1): **one Next.js app** for both the API (Route Handlers in `src/app/api/`) and the website
- this project will be hosted on the same VPS as the n8N that scraped data
- create api (D2: every endpoint is under `/api`, because `/events` is the website page):
  - `GET /api/events`
    - params:
      - venue
      - language (fallback en → fr → nl per event)
    - (D5) reads **PostgreSQL**, never the json files: the DB is the single source of truth for the API, the website
      and the MCP server planned later
    - returns the same JSON shape as the n8n endpoint `GET /webhook/scraper/events` (bare array of `Event`)
    - abuse protection (D6): rate limit per IP in Coolify's proxy (Traefik) + in-app limiter (JSON `429`) + `Cache-Control`
  - `POST /api/events/fetch` (D3: POST, it's a command, not "store this resource")
    - auth token (`EVENTS_FETCH_TOKEN` in `.env`, sent as `Authorization: Bearer …`)
    - reads the scraped json files and upserts them all into the postgresql database, in one transaction
    - the **only** code that reads the json files; called by n8n at the end of the scrape loop
- postgresql database, accessed with **Drizzle ORM** on top of `pg` (D4); migrations are generated `.sql` files, committed
  - explain how to setup it
  - create documentation file explaining the table structure based on the scraped json file structure
  

## user-facing website
consumes the data
features
- list of events with filters
- if unauthenticated users: consult the list
  - thumbnail, title of event..
  - if concert event type: play button that opens youtube with as search term the even title
- authentication process
  - when user is authenticated
  - consult events but has extra options:
    - like button
    - dislike button > will hide items from the list (but theres a filter to see liked/disliked)
    - will attend button
other feats
- last refresh timestqp
- suggestion feat so user suggest venue

## MCP
- an mcp that will let users perform similar actions as the user-facing website

# Tech

## tech stack
- next js
- typescript
- postgresql (stores the scraped events for search/filter, and the users' likes / dislikes / attendance)
- react native will be used for a future mobile application

## hosting
- the VPS is managed with **Coolify v4.7.9** (self-hosted PaaS): apps, databases and n8n are Coolify resources (Docker containers)
- Coolify's built-in reverse proxy handles domains and HTTPS (Let's Encrypt); don't plan a separate nginx
- PostgreSQL is a Coolify database resource; env variables (secrets) are set in the Coolify UI, never committed
- dev = Mac (`npm run dev` + PostgreSQL in local Docker), prod = Coolify; see `documentation/tasks/00003 - REST API - postgresql setup.md`
