---
name: sdd-specs-to-tasks
description: Use when turning a feature's specs.md into its tasks.md (methodology step 3, Spec Kit's plan + tasks), when the user says "write the tasks", "specs to tasks", "plan the work", "create tasks.md" for a feature, or after a spec changed and its tasks must follow.
---

# Specs to tasks

Step 3 of `docs/project-methodology.md`: pick the tech, set up what's needed, cut the work into tasks → the
feature's `tasks.md`.

Each task is later built by `/sdd-implement-task`, one per run, and checked by `/sdd-cross-check-tasks`. Write tasks those
skills can use.

## The feature folder

Every path below without `docs/` in front is inside the feature's folder `docs/features/NNN-feature-name/` (the
**feature folder**). Which feature: the one the user names ("feature 002"). None named → **always ask first**, before
reading or asking anything else, and suggest the **latest** feature (highest number) whose folder has a `briefing.md`
and a `specs.md` but no `tasks.md` yet; name the other candidates too (at `tasks 🔲` in `docs/features.md`). Never
pick one silently, even when only one fits. Once the user answers, name the feature (number + name) in your first
message.

## Asking the user

Ask in plain chat text, **one question per message**: the context, the options, a recommendation; then wait for the
answer before the next question. (The user's preference: no `AskUserQuestion` dialog, no numbered list of questions.)

## Read first, in this order

1. `CLAUDE.md`: project rules, md styling, links to the other docs.
2. `docs/project-methodology.md`: where this step sits and what comes before and after it.
3. `specs.md`: the input. Read all of it. Running this skill means the user approves the spec. Open questions 🔲
   that block the plan: say so and ask before going on.
4. `docs/project-documentation.md` (the stack and how each part is used) and every doc `CLAUDE.md` or the spec links
   to: for the decided tech and constraints.
5. `tasks.md` if it exists: update it, don't start over. Keep task numbers and ✅ items as they are.
6. The code the feature touches (`src/`, `package.json`): what exists already, what can be reused (e.g. `EventCard`,
   the shadcn components in `src/components/ui/`, `src/lib/`).

## Clarify before writing

- Tech not decided yet (a new library, an external API, an account, a key): list the choices with a recommendation
  and ask, one at a time. A library that isn't in `docs/project-documentation.md` needs the user's OK.
- Order or scope doubts (what's risky, what can wait): ask, don't guess.

## Order of the tasks

1. **Setup** (only if the feature needs it): a new library, a database migration, an env variable (in
   `.env.example`), an external account. STOP: the app starts, `npm test` and `npm run build` pass.
2. **Risky core first**: the logic the feature depends on and that could fail (a query, an external API, an import
   change). Build it and test it on its own, before the screens use it.
3. **The feature**, roughly one screen or one user flow per task: logic first (test first), then the UI that uses it.
4. **After the line**: the Shoulds, in the spec's order.

## Write `tasks.md`

Follow the md styling in `CLAUDE.md` (bullets, 🔲/✅). Shape:

```markdown
# Tasks

## Task N: <what it does>
- Spec: M3, M4, §Screens/<screen>
- 🔲 <one thing that gets built>
- 🔲 <tests for it>
- 🔲 analytics: `event-name` on <element> (data: `…`), `other-event` on <element>
- **STOP**:
  - 🔲 <one step the user does to check it, and what they should see>
  - 🔲 <next step>
```

- Number tasks across the whole file (1, 2, 3, …). They are "feature NNN, task N", never confused with the old
  numbered task documents of `001-v1` ("task 013").
- Every task links back to the spec ids it builds (`M…`, `S…`) and the screen section.
- Every item says what gets built, not "work on X". Tests are their own items.
- **Tests**: unit tests (Vitest) on the logic behind the feature; database tests where it reads or writes
  PostgreSQL (they run against the test database, see `docs/project-documentation.md`). No end-to-end tests.
- **Analytics**: every task that adds or changes something clickable (button, link, card, toggle, dropdown) or an
  action that matters (a filter, a search) has an analytics item listing its events: name (kebab-case, what the
  user did), where, data. A removed feature: an item that removes its events. (Rules: `CLAUDE.md` "# ANALYTICS".)
- **Translations**: a task with new texts has them in `translations/en.json`, `fr.json` and `nl.json`.
- **Docs to update**: a task that changes an endpoint, the MCP, the database or the stack has an item for the doc
  `CLAUDE.md` names for it (`docs/api-reference.md`, `docs/mcp-documentation.md`, `docs/database/`,
  `docs/project-documentation.md`).
- A task is small enough for one run and one commit: a few items, one STOP.
- The STOP is written so the user can test it by hand: open this, click that, see this. One 🔲 bullet per step.
  - Prefer steps a command can check too (`npm test`, a `curl`, a row in the database): `/sdd-implement-task` runs those
    itself and ticks them.
  - Steps that need a person's eye (how it looks, how it feels, on a phone) go to the user.
- Last section: **After the line** with the Shoulds.

## Rules

- Every Must has a home in a task. Every task item has a spec line behind it: nothing invented.
- Ideas outside the spec go under Later in the spec, not into tasks.
- Plan only: code and setup commands belong to the task items, built later by `/sdd-implement-task`.
- The spec stays as it is, except answered open questions → ✅ after the user answers them.

## Finish

1. Report:
   - number of tasks
   - the order and why (what's risky, what comes first)
   - tech choices made and the questions still open
2. Ask the user to review and approve `tasks.md`. Fix what they point out.
3. Once approved: set the feature's line in `docs/features.md` to `tasks 0/N 🔲`, then commit as `CLAUDE.md` says
   (version bump if the app changed, `docs/tasks-log.md` entry, message = the log title): `Feature NNN: tasks from specs`. Suggest
   running `/sdd-cross-check-tasks` next. Then stop.

## Red flags

| Thought | Do instead |
|---|---|
| "I'll pick this library, it's the usual one" | Ask if it's not in `docs/project-documentation.md`. |
| "Setup is quick, I'll just run it now" | Not here: setup is a task, built by `/sdd-implement-task`. |
| "One big task for the whole screen" | Split: logic, then UI, each with its own STOP. |
| "The risky part can come at the end" | Risky core comes first. |
| "This Must doesn't fit anywhere" | Make a task for it, or report it. Never drop it. |
| "Analytics is obvious, no need for an item" | Every clickable element gets its event, listed in the task. |
| "Tasks are written, I'll start Task 1" | Stop. The user approves first. |
