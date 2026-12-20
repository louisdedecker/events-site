# ABOUT THIS PROJECT

## Project docs
- What we build, one folder per feature: [docs/features.md](docs/features.md) lists them all. Feature 001
  (`docs/features/001-v1/`) is everything built before the feature folders: its specs and task documents.
- What each part must do: `docs/features/001-v1/specs/` (see "## Parts and specs"). Read the relevant file before a
  task.
- Tech stack and how each part is used: [docs/project-documentation.md](docs/project-documentation.md) (see "# TECH").
- How we work: [docs/project-methodology.md](docs/project-methodology.md) (see "# SKILLS").

## Name
Working name: **bel-events** (2026-11-28; the final name is still open, see `docs/features/001-v1/tasks/project name.md`).
Infrastructure names: Coolify project `bel-events`, resources `bel-events-db` / `bel-events-app`, `package.json` name
`bel-events`; PostgreSQL database and user: dev (Mac) `bel_events` (underscore: a dash would need quotes in SQL), prod
`postgres` / `postgres` (Coolify's default, in `bel-events-db`; its backups are `pg-dump-postgres-….dmp`).
Table names, `/api/events` and `EVENTS_*` variables keep their names.

## Parts and specs
What each part must do is in `docs/features/001-v1/specs/` (the product requirements, written before the feature
folders; what becomes of them is still open; read the relevant file before a task):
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
I'm not fluent with next.js/postgresql, so whenever i ask you to perform a big task you'll create a feature folder in ./docs/features (see `docs/project-methodology.md`) in which you'll put a highlevel overview of what you're going to do, then go a little more indepth (with sample code?) of the implementation so I as a developer can learn from the process

# QUESTIONS
- every time Claude Code asks me a question, it asks **interactively**, with the `AskUserQuestion` dialog: the options,
  what each one means, the recommended one first; never as plain text in the chat
  - this wins over the skills that say to ask in plain chat text

# TECH

## stack and hosting
The stack, hosting, dev vs production, commands and folders: [docs/project-documentation.md](docs/project-documentation.md).
The rules that go with them:
- use the libraries it lists; don't add one that isn't there without asking
- GitHub operations: the `gh` CLI
- Coolify's built-in proxy handles domains and HTTPS (Let's Encrypt): don't plan a separate nginx
- secrets are set in the Coolify UI (prod) or `.env.local` (dev), never committed
- Docker images stay lightweight (alpine, multi-stage, Next.js `standalone`, strict `.dockerignore`): any change to
  a `Dockerfile`, `.dockerignore` or `output` in `next.config.ts` follows [docs/docker-images.md](docs/docker-images.md)
- mails in dev go to Mailpit (http://localhost:8025), never to a real inbox

## components
- every list of events on the website (the `/events` list, profile lists, liked artists' events, …) renders each
  event with the **one** `EventCard` component (`src/components/event-card.tsx`); never copy its markup into a page
  - a new need (e.g. hide a button on one page) becomes a prop of `EventCard`, not a second card
  - its look is in `src/components/event-cell/`, shared with the chat's event cards (feature 005): change the look
    there. These parts only draw, what a tap does is passed in; never import Next.js, a Server Action or the
    analytics there (`bundle.test.ts` checks it)
  - there is no details view any more (removed 2026-12-16, what it showed: `docs/backlog.md`): the preview pop-up
    shows the same `EventCard` (`inPreview`)
- controls (buttons, dropdowns, inputs, confirmations) are **shadcn/ui** components (`src/components/ui/`, added with
  `npx shadcn@latest add <name>`, task 036); a link that looks like a button: `cn(buttonVariants({ variant }))`
- icons: **lucide-react** (`import { HeartIcon } from "lucide-react"`), no hand-drawn SVG (YouTube's and Spotify's logos excepted: `src/components/brand-icons.tsx`)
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
- **events must stay anonymous, and our code is what guarantees it**: Umami doesn't store the IP address and sets no
  cookie, but it stores the event data, page path and page title **exactly as we send them** (no filtering)
  - **never send** anything that says who the visitor is: e-mail, name, user id, session id, token, IP address, or a
    hash of one of these
  - **never send** text typed by a visitor (feedback message, venue suggestion, artist names added in a form…): send a
    type or a count instead. Only exception: the search text (task 034, decision 7)
  - **never call** `umami.identify()`, it ties the visits to a person
  - keep `data-exclude-search="true"` on the tracker (URLs are sent without what follows `?`), and never put personal
    data in a page's path or title
  - new data in an event: check it against this list before adding it to `EVENT_FIELDS` (`src/lib/analytics.ts`); in
    doubt, ask me
  - enforced in code: `track()` drops fields that aren't in `EVENT_FIELDS` and removes e-mail addresses from values;
    `analytics.test.ts` fails on `identify()` or a tracker call outside `track()`. Never weaken these to make a test pass
  - don't write "fully anonymous" on the site: Umami groups a visitor's events under a pseudonymous id (a hash of IP
    address + browser, changes monthly by default) with country, region, city and device

# TASKS

## features
- new work is a **feature**: a folder `docs/features/NNN-feature-name/` (briefing, specs, tasks, notes) and a line in
  `docs/features.md`; numbering, statuses and steps: `docs/project-methodology.md`
- a small change (a colour, a typo, a fix in one place) gets no folder: only its entry in the task log
- when a feature is created, Claude Code **asks me the open questions** (decisions it can't make alone) and writes my
  answers into its documents as decisions
- once a decision is reached, **remove** the assumption or open question it replaces: don't keep the old version and
  don't strike it through (~~like this~~), the documents only show what is decided now
- the same when a decision **changes** (I answer a new question, or revise an earlier answer): rewrite the decision in
  place with the new choice, don't keep the old decision next to it, struck through or marked "replaced"/"was"
  - keep the relevant info: the reason for the current choice, constraints and details that still apply
  - drop what only explained the old choice

## old task documents (feature 001)
- the work before the feature folders, in `docs/features/001-v1/tasks/`, named `[number] - [status emoji] - [task name].md`
  (`013 - ✅ - website - authentication.md`); refer to one by its number: "task 013"
- status emoji: ✅ when **all** its items are done, 🔲 otherwise; when it changes, rename the file and update every link
  to it (`docs/features/001-v1/tasks.md`, `tasks-log.md`, other tasks, specs, docs)
- ideas not planned yet have no number: `google login.md`; when one gets planned, it becomes a new feature folder
- no new task documents here: new work is a feature

## task log
- whenever I ask Claude Code to perform a task, it adds **one entry** to `docs/tasks-log.md`
  (newest at the bottom):
  - timestamp (`yyyy-mm-dd hh:mm`) and task title
  - a link to the feature folder (or old task document) when there is one
  - when there is none: a short explanation of what was done, **2 lines max**
- format (example entries):
  ```
  - 2026-12-12 10:00 · Feature 002: specs from briefing · [002-my-artists](features/002-my-artists/)
  - 2026-11-28 00:45 · Add task log rule to CLAUDE.md
    Added the "# tasks" section to CLAUDE.md and created this log file.
  ```

read documentation /Users/louisdedecker/Documents/development/projects/20260611 scraper - events - api/documentation/events-documentation

## commit after a series of decisions / tasks
- Claude Code **commits** when a series of decisions or task updates is finished (and its `tasks-log.md` entry is
  written), **not** after every single question answered or small edit
  - e.g. a round of open questions answered and written into the task document = one commit, not one per answer
  - a task I asked to execute = one commit when it is finished
- commit message = the title of that series, the same text as in the log entry
  (e.g. `Execute task 003 part C: Drizzle connected`, `Task 024: MCP decisions (…)`)
- one commit per series, with only its changes (`git add` those files, not unrelated work in progress)
- **bump the build version** only when the commit changes the app: before committing, run
  `npm version patch --no-git-tag-version` (`0.1.0` → `0.1.1`; updates `package.json` and `package-lock.json`, no git
  tag) and `git add` both files with the commit; the footer and the MCP `serverInfo` show this version
  (`src/lib/version.ts`)
  - the app = any file outside `docs/`, `.claude/` and the root `.md` files (`src/`, `translations/`, `public/`,
    dependencies, `Dockerfile`, config, migrations…)
  - no bump when the commit only touches docs, skills, `CLAUDE.md` or the task log
  - minor / major bumps (`npm version minor|major --no-git-tag-version`) only when I ask
- commit on the current branch; **don't push** unless I ask
- never commit secrets: `.env.local` and other `.env*` files stay ignored (only `.env.example` is committed)

# SKILLS

How we work, step by step, and which skill runs each step: [docs/project-methodology.md](docs/project-methodology.md)
(GitHub Spec Kit's order: briefing → spec → tasks → cross-check → implement → review → verify → ship).
- step skills, in `.claude/skills/`, all prefixed `sdd-` (spec-driven development): `/sdd-new-feature`,
  `/sdd-briefing-to-specs`, `/sdd-specs-to-tasks`, `/sdd-cross-check-tasks`, `/sdd-implement-task` (one task, ends
  at its STOP), `/sdd-implement-tasks` (several in a row, one subagent per task)
- helper skills, in `.claude/skills/`, loaded while building: `codebase-design`, `vercel-react-best-practices`,
  `web-design-guidelines`
- helper skill, loaded while writing a briefing or a spec: `html-wireframe` (the screens of a feature)
- Superpowers: only the ones the methodology names (`brainstorming` for the analysis, `test-driven-development`,
  `systematic-debugging`, `verification-before-completion`, `finishing-a-development-branch`); the step skills replace
  `writing-plans`, `executing-plans` and `subagent-driven-development`
- small edit, question or documentation change: no step skill needed

The rules in this file (tasks, log, commits, documentation) win over any skill.

# Documentation
- `docs/project-methodology.md`: how we work (steps and skills), see "# SKILLS"
- `docs/project-documentation.md`: the tech stack and how each part is used, **as it is now**
  - a task that adds or removes a library, a folder or a command, or changes how a part works, updates it **in the
    same task**
- `docs/features.md` and `docs/features/`: one folder per feature (briefing, specs, tasks, notes), see "# TASKS"
  - `docs/features/001-v1/`: the specs per part and the task documents written before the feature folders
- `docs/tasks-log.md`: one entry per thing done, see "## task log"
- `docs/docker-images.md`: the rules every Docker image follows (small images) and how to check its size
- `docs/database/`: reference documents about the PostgreSQL database, describing it **as it is now**
  - `README.md`: index of the folder + quick facts (dev vs prod, names, ports)
  - `local-database.md`: the dev database in Docker (ports, commands, DBeaver, reset, troubleshooting)
  - `schema.md`: table structure (deliverable of task 004)
  - any new database-related reference doc goes in this folder and gets a line in its `README.md`
  - when the database changes (setup, ports, names, tables), update these documents in the same task
- `docs/api-reference.md`: reference of every API endpoint, describing them **as they are now**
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
  `/api/mcp` methods and tools); when a tool changes, update it in the same task (`api-reference.md` only points to it)
  - ⚠️ **whenever a task changes the MCP** (tool, argument, description, `_meta`, cards page, instructions), Claude Code
    ends its answer with a **big reminder**: after the deploy, hit **refresh tool list** on the bel-events connector in
    Claude and test in a new conversation (Claude keeps the old tool list)



# MD styling
## File names
- `.md` files and the folders in `docs/` are named in **kebab-case**: lowercase words joined with `-`
  (`docker-images.md`, `tasks-log.md`, `002-my-artists/`), no `_`, no spaces, no extra dots
  - exceptions: `README.md`, `CLAUDE.md`, `AGENTS.md`, `SKILL.md` (tools look for these names) and the old task
    documents of feature 001

## Emojis
- Whenever you write a Markdown file with a status that is either to do or done (sent, answered, finished, checked...), show it with emojis: ✅ for done, 🔲 for to do. Example: `sent ✅ · answered 🔲`.
