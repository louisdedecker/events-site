# ABOUT THIS PROJECT

## Project docs
- What each part must do: `docs/specs/` (see "## Parts and specs"). Read the relevant file before a task.
- Tech stack and how each part is used: [docs/project-documentation.md](docs/project-documentation.md). Use the
  libraries it lists; don't add one that isn't there without asking.
- How we work: [docs/project_methodology.md](docs/project_methodology.md) (see "# SKILLS").

## Name
Working name: **bel-events** (2026-11-28; the final name is still open, see `docs/tasks/project name.md`).
Infrastructure names: Coolify project `bel-events`, resources `bel-events-db` / `bel-events-app`, `package.json` name
`bel-events`; PostgreSQL database and user `bel_events` (underscore: a dash would need quotes in SQL).
Table names, `/api/events` and `EVENTS_*` variables keep their names.

## Parts and specs
What each part must do is in `docs/specs/` (the product requirements; read the relevant file before a task):
- `api-specs.md`: REST API (decisions D1–D6, endpoints), database, MCP server
- `website-specs.md`: the user-facing website (features, status)
- `mobile-app-specs.md`: the future mobile app (React Native / Expo, login constraints)

When a decision changes what a part must do, update its spec file in the same task.

Every spec file ends with a `# Status` section that lists its items (features, endpoints, decisions…) with an emoji
status (✅ done, 🔲 to do) and, when there is one, the task number:
```
# Status
- list of events + filters · done ✅ · task 011
- authentication · analysed, not built 🔲 · task 013
```
When an item's status changes, update this section in the same task.

# FOREWORD
The purpose of this project is for me to learn and observe what you do 
I'm not fluent with next.js/postgresql, so whenever i ask you to perform a big task you'll create a document inside ./docs/tasks in which you'll put a highlevel overview of what you're going to do, then go a little more indepth (with sample code?) of the implementation so I as a developer can learn from the process

# TECH

## tech stack
- next js
- typescript
- postgresql (stores the scraped events for search/filter, and the users' likes / dislikes / "interested" marks)
- react native will be used for a future mobile application

## hosting
- the code is hosted on **GitHub**: `git@github.com:louisdedecker/bel-events.git` (remote `origin`, branch `main`); use the `gh` CLI for GitHub operations
- the VPS is managed with **Coolify v4.7.9** (self-hosted PaaS): apps, databases and n8n are Coolify resources (Docker containers)
- Coolify's built-in reverse proxy handles domains and HTTPS (Let's Encrypt); don't plan a separate nginx
- PostgreSQL is a Coolify database resource; env variables (secrets) are set in the Coolify UI, never committed
- dev = Mac (`npm run dev` + PostgreSQL in local Docker), prod = Coolify; see `docs/tasks/003 - 🔲 - REST API - postgresql setup.md`
- emails in dev: the app sends to **Mailpit** (local Docker, SMTP port 1025), read them at **http://localhost:8025**;
  nothing reaches a real inbox (task 013). Prod sends through Resend (SMTP settings in Coolify)

## components
- every list of events on the website (the `/events` list, profile lists, liked artists' events, …) renders each
  event with the **one** `EventCard` component (`src/components/event-card.tsx`); never copy its markup into a page
  - a new need (e.g. hide a button on one page) becomes a prop of `EventCard`, not a second card
  - the full view of one event is `EventDetails` (`src/components/event-details.tsx`), shared by the detail page and
    the overlay in the same way
- controls (buttons, dropdowns, inputs, confirmations) are **shadcn/ui** components (`src/components/ui/`, added with
  `npx shadcn@latest add <name>`, task 036); a link that looks like a button: `cn(buttonVariants({ variant }))`
- icons: **lucide-react** (`import { HeartIcon } from "lucide-react"`), no hand-drawn SVG (YouTube's logo excepted)
- brand colour **#0E7C78** (the logo's teal): shadcn's `--primary` in `globals.css`; use `bg-primary` / `text-primary`,
  not a hard-coded colour (task 037)

## writing Next.js / React code
- **Next.js docs of the installed version**: `node_modules/next/dist/docs/` holds the docs that match the installed
  Next.js (16.x), more up to date than what Claude Code remembers; use them **sparingly** (the folder is ~850k tokens):
  - only `01-app/` (the App Router); `02-pages/` is the old Pages Router, not used here
  - search first (`grep -ril "revalidate" node_modules/next/dist/docs/01-app`), then read the **one** matching file
  - when to look: a Next.js feature not used in this project yet (caching, metadata, middleware/proxy, Server
    Actions, …), an API whose signature or behaviour may have changed, or a build / runtime error about Next.js
  - not for small edits that follow a pattern the project already uses
- **React performance rules**: the `vercel-react-best-practices` skill (`.claude/skills/`, from
  `vercel-labs/agent-skills`) applies when writing or reviewing components, pages and data fetching; read its
  `SKILL.md` index, then only the rule files that fit (`rules/…`), not its full `AGENTS.md`
  - update it with `npx skills update vercel-react-best-practices`


# ANALYTICS
Visitor statistics go to **Umami**, self-hosted (`https://umami-analytics.supertoaster.be`); how it works: task 034.
- **every (new) feature records analytics events**: each item that can be clicked (button, link, card, toggle, dropdown…)
  and each action that matters (a filter, a search…)
  - the task document of a feature lists its events (name, where, data); part of "done when"
  - a changed or removed feature: update or remove its events in the same task
- how: `data-track="event-name"` (+ `data-track-…` for data) on the element, or `track()` from `src/lib/analytics.ts`
  in an existing handler; never Umami's own `data-umami-event` (it reloads the page on a `<Link>`)
- names: kebab-case, what the user did (`event-link`, `ticket-link`)
- **never send** an e-mail, a user id, or a token; URLs are sent without what follows `?`

# TASKS

## task documents
- stored in `docs/tasks/`
- planned tasks are named `[number] - [status emoji] - [task name].md`, no dates:
  `001 - ✅ - REST API - nextjs project setup.md`, `013 - 🔲 - website - authentication.md`, …
  - number: incremental, 3 digits (`001`, `021`, `105`)
  - a new planned task takes the highest existing number + 1
  - status emoji: ✅ when **all** its subtasks are done (every checkbox / "done when" item, nothing left 🔲), 🔲 otherwise
  - when a task's status changes, rename its file and update every link to it (`tasks_log.md`, other tasks, specs, docs)
  - refer to another task by its number only: "task 003" (the number never changes, the emoji does)
- tasks not planned yet (for later) have **no number and no prefix**, just the name: `[task name].md`
  (e.g. `google login.md`)
  - when such a task gets planned, rename it with the next free number and its status emoji
    (`030 - 🔲 - google login.md`)
- when a task is created, Claude Code **asks me the open questions** (decisions it can't make alone) and writes my
  answers into the task document as decisions
- once a decision is reached, **remove** the assumption or open question it replaces: don't keep the old version and
  don't strike it through (~~like this~~), the task document only shows what is decided now
- the same when a decision **changes** (I answer a new question, or revise an earlier answer): rewrite the decision in
  place with the new choice, don't keep the old decision next to it, struck through or marked "replaced"/"was"
  - keep the relevant info: the reason for the current choice, constraints and details that still apply
  - drop what only explained the old choice
- `001 - 🔲 - REST API - overview.md` lists the REST API tasks in order of work, and the later tasks

## task log
- whenever I ask Claude Code to perform a task, it adds **one entry** to `docs/tasks/tasks_log.md`
  (newest at the bottom):
  - timestamp (`yyyy-mm-dd hh:mm`) and task title
  - a link to the task `.md` file when there is one
  - when there is no task `.md` file: a short explanation of what was done, **2 lines max**
- format (example entries):
  ```
  - 2026-11-28 00:40 · Rename task files to incremental numbers · [001 - 🔲 - REST API - overview.md](001%20-%20🔲%20-%20REST%20API%20-%20overview.md)
  - 2026-11-28 00:45 · Add task log rule to CLAUDE.md
    Added the "# tasks" section to CLAUDE.md and created this log file.
  ```

read documentation /Users/louisdedecker/Documents/development/projects/20260611 scraper - events - api/documentation/events-documentation

## commit after a series of decisions / tasks
- Claude Code **commits** when a series of decisions or task updates is finished (and its `tasks_log.md` entry is
  written), **not** after every single question answered or small edit
  - e.g. a round of open questions answered and written into the task document = one commit, not one per answer
  - a task I asked to execute = one commit when it is finished
- commit message = the title of that series, the same text as in the log entry
  (e.g. `Execute task 003 part C: Drizzle connected`, `Task 024: MCP decisions (…)`)
- one commit per series, with only its changes (`git add` those files, not unrelated work in progress)
- **bump the build version** in every commit: before committing, run `npm version patch --no-git-tag-version`
  (`0.1.0` → `0.1.1`; updates `package.json` and `package-lock.json`, no git tag) and `git add` both files with the
  commit; the footer and the MCP `serverInfo` show this version (`src/lib/version.ts`)
  - minor / major bumps (`npm version minor|major --no-git-tag-version`) only when I ask
- commit on the current branch; **don't push** unless I ask
- never commit secrets: `.env.local` and other `.env*` files stay ignored (only `.env.example` is committed)

# SKILLS

How we work, step by step, and which skill runs each step: [docs/project_methodology.md](docs/project_methodology.md)
(GitHub Spec Kit's order: briefing → spec → tasks → cross-check → implement → review → verify → ship).
- step skills, in `.claude/skills/`: `/briefing-to-specs`, `/specs-to-tasks`, `/cross-check-tasks`, `/implement-task`
  (one task, ends at its STOP), `/implement-tasks` (several in a row, one subagent per task)
- helper skills, in `.claude/skills/`, loaded while building: `codebase-design`, `vercel-react-best-practices`,
  `web-design-guidelines`
- Superpowers: only the ones the methodology names (`brainstorming` for the analysis, `test-driven-development`,
  `systematic-debugging`, `verification-before-completion`, `finishing-a-development-branch`); the step skills replace
  `writing-plans`, `executing-plans` and `subagent-driven-development`
- small edit, question or documentation change: no step skill needed

The rules in this file (tasks, log, commits, documentation) win over any skill.

# Documentation
- `docs/project_methodology.md`: how we work (steps and skills), see "# SKILLS"
- `docs/project-documentation.md`: the tech stack and how each part is used, **as it is now**
- `docs/specs/`: product specs per part (API, website, mobile app), see "## Parts and specs"
- `docs/tasks/`: task documents (plans, the *why* and *how we built it*) and `tasks_log.md`, see "# TASKS"
- `docs/database/`: reference documents about the PostgreSQL database, describing it **as it is now**
  - `README.md`: index of the folder + quick facts (dev vs prod, names, ports)
  - `local-database.md`: the dev database in Docker (ports, commands, DBeaver, reset, troubleshooting)
  - `schema.md`: table structure (deliverable of task 004)
  - any new database-related reference doc goes in this folder and gets a line in its `README.md`
  - when the database changes (setup, ports, names, tables), update these documents in the same task
- `docs/api-endpoints.md`: reference of every API endpoint, describing them **as they are now**
  - every time Claude Code creates or changes an API endpoint, it documents it in this file **in the same task**
  - per endpoint:
    - method + path (e.g. `GET /api/events`) and the route file (`src/app/api/.../route.ts`)
    - short description of what it does
    - auth (none, or `Authorization: Bearer …` with the env variable it checks)
    - params: query / path / body parameters, with type, required or optional, default and allowed values
    - response: status codes and the JSON shape (with a short example)
    - a `curl` example, for dev (`http://localhost:3000`) and, when relevant, with the auth header
  - when an endpoint is removed, remove it from this file too
- `docs/mcp-documentation.md`: the MCP server **as it is now** (code, connect a client, test and debug, the
  `/api/mcp` methods and tools); when a tool changes, update it in the same task (`api-endpoints.md` only points to it)
  - ⚠️ **whenever a task changes the MCP** (tool, argument, description, `_meta`, cards page, instructions), Claude Code
    ends its answer with a **big reminder**: after the deploy, hit **refresh tool list** on the bel-events connector in
    Claude and test in a new conversation (Claude keeps the old tool list)



# MD styling
## Emojis
- Whenever you write a Markdown file with a status that is either to do or done (sent, answered, finished, checked...), show it with emojis: ✅ for done, 🔲 for to do. Example: `sent ✅ · answered 🔲`.
