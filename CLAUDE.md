# ABOUT THIS PROJECT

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

The Matt Pocock skills are a plugin of this project (`.claude/settings.json`); their commands start with
`/mattpocock-skills:` (left out below). 👤 = only I can start it, by typing it: Claude Code **suggests** the next one at
the end of its answer. The others Claude Code can start itself.

## Order: from idea to done
1. `grill-with-docs` 👤: interview about the idea, **one question per message**, in plain text
   - only when a question needs something to look at or try: `handoff` 👤 → `prototype` in a new session → `handoff` 👤 back
2. does the work fit in this session?
   - **yes**: step 3 right away
   - **no**: `to-spec` 👤, then `to-tickets` 👤 (steps 1–2 in the same session), then `/clear`
3. `implement` 👤, one ticket per session, blockers first (`/clear` between tickets); it uses:
   - `tdd`: one test, then the code that makes it pass
   - `vercel-react-best-practices` when it writes components, pages or data fetching
   - `mattpocock-skills:code-review` (always with the prefix: `/code-review` alone is Claude Code's own). It must also
     cover uncommitted work: `git diff <fixed point>`, not `<fixed point>...HEAD`
4. `retro` 👤: before `/clear`, after a bigger task or one that went wrong

`implement-spec` 👤 (parallel agents on a separate branch) only when I ask: I want to follow the work ticket by ticket.

## Other starting points
- something is broken: `diagnosing-bugs` → fix with a regression test → `retro` 👤
- a raw bug report or request: `triage` 👤 → `implement` 👤 (not for tickets made by `to-tickets`)
- too big and unclear for one session: `wayfinder` 👤 → `to-spec` 👤 → `to-tickets` 👤 → `implement` 👤
- facts to look up first: `research` → `grill-with-docs` 👤
- upkeep of the code: `improve-codebase-architecture` 👤 → `grill-with-docs` 👤
- small edit, question or documentation change: no flow needed
- not sure which one: `ask-matt` 👤

## Superpowers
Where both cover the same step, use the Matt Pocock skill: not `superpowers:brainstorming`, `writing-plans`,
`executing-plans`, `subagent-driven-development`, `test-driven-development`, `systematic-debugging` or
`requesting-code-review`. The other Superpowers skills still apply (e.g. `verification-before-completion`).

The rules in this file (tasks, log, commits, documentation) win over any skill.

## Agent skills

### Issue tracker
Specs and tickets are the task documents in `docs/tasks/`. See `docs/agents/issue-tracker.md`.

### Triage labels
The five default labels, on a `Triage:` line in the task document. See `docs/agents/triage-labels.md`.

### Domain docs
Single-context: `GLOSSARY.md` at the root, ADRs in `docs/adr/`. See `docs/agents/domain.md`.

# Documentation
- `docs/specs/`: product specs per part (API, website, mobile app), see "## Parts and specs"
- `docs/tasks/`: task documents (plans, the *why* and *how we built it*) and `tasks_log.md`, see "# TASKS"
- `docs/agents/`: how the Matt Pocock skills use this repo (issue tracker, labels, domain docs), see "# SKILLS"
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
