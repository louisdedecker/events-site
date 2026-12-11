---
name: sdd-implement-task
description: Use when building one of the numbered tasks in a feature's tasks.md (methodology step 5), when the user says "implement task N", "next task", "start task N" or "build the next step", or when a task's STOP check needs to be run before moving on.
---

# Implement a task

Step 5 of `docs/project-methodology.md`: build one task from the feature's `tasks.md`, end to end, ending at its
**STOP**. One task per run: the next one waits for the user.

## The feature folder

Every path below without `docs/` or `src/` in front is inside the feature's folder `docs/features/NNN-feature-name/`
(the **feature folder**). Which feature: the one the user names ("feature 002, task 3"). None named → **always ask
first**, before reading or asking anything else, and suggest the **latest** feature (highest number) whose `tasks.md`
still has open tasks (a 🔲 item or STOP step; `tasks …🔲` in `docs/features.md`); name the other candidates too.
Feature 001 (the old work) only when the user names it. Never pick one silently, even when only one fits. Once the
user answers, name the feature (number + name) in your first message. Which task: the one named, otherwise the first
task with a 🔲 item.

## Asking the user

Ask in plain chat text, **one question per message**: the context, the options, a recommendation; then wait for the
answer before the next question. (The user's preference: no `AskUserQuestion` dialog, no numbered list of questions.)

## Read first, in this order

1. `CLAUDE.md`: project rules, md styling, links to the other docs.
2. `docs/project-methodology.md`: where this step sits and what comes before and after it.
3. The task in `tasks.md`: its 🔲 items and its **STOP**. The STOP is the definition of done.
4. The spec ids and sections the task points to in `specs.md` (`M…`, `S…`, screens). Read `briefing.md` only for the
   reason behind an item.
5. `docs/project-documentation.md` and every doc `CLAUDE.md` or the task links to that touches this work.

## Before writing code

- Check that the previous task is ✅, items **and** STOP steps. If not, say so and ask before going on.
- **Items from earlier tasks**: an item marked `(from Task K)` in this task's list was added by an earlier task.
  Build it like any other item.
- **Previous STOP steps still 🔲**: ask the user whether they tested them and they're ok, one step per message,
  naming the step. Ask the previous task's ⚠️ questions still 🔲 the same way (see "After the report").
  - Ok → tick it ✅ in `tasks.md`.
  - Not tested → leave 🔲 and ask whether to go on anyway.
  - Not ok → fix it first (see "After the report"), then start the new task.
- `specs.md` or `tasks.md` not approved yet, or an open question 🔲 that blocks this task: say so and ask.
- List the items you'll build, in order, as todos.

## While building

Follow `CLAUDE.md` and the docs it links to. Load the skill for each kind of work before doing it:

| Work | Skill |
|---|---|
| Next.js APIs (routes, Server Actions, caching, proxy, metadata) | the docs of the installed version, `node_modules/next/dist/docs/01-app/` (search first, read one file; see `CLAUDE.md`) |
| React components, pages, data fetching | `vercel-react-best-practices` |
| Screens, forms, keyboard, accessibility | `web-design-guidelines` (review once built) |
| Module boundaries and interfaces | `codebase-design` |
| Logic: queries, calculations, parsing | `superpowers:test-driven-development` (test first) |
| A bug you can't explain | `superpowers:systematic-debugging`, not guesswork |

- Build only what the task lists. An idea outside it goes under **Later** in `specs.md`, not into the code.
- Respect the principles in the spec and the rules in `CLAUDE.md`: they are the project's constitution (one
  `EventCard`, shadcn/ui controls, lucide icons, `primary` colour, analytics, EN / FR / NL texts).
- Check existing components and modules before writing new ones; extract on the second use.
- **Tests**: unit tests (Vitest) for the logic; put it in plain modules (`src/lib/…`), not in components, so it can
  be unit tested. Database tests run against the test database: the local PostgreSQL container must be up
  (`npm run db:up`).
- **Analytics**: add the events the task lists (`data-track` on the element, or `track()` in an existing handler).
- **Docs**: update in this task the docs `CLAUDE.md` names for what you changed (`docs/api-reference.md`,
  `docs/mcp-documentation.md`, `docs/database/`, `docs/project-documentation.md`, the part specs).
- **Tick items as you go**: an item is done when its code is written and its tests pass (logic), or it works when you
  run it (UI). Then tick it 🔲 → ✅ in `tasks.md` right away, so the file shows progress while you work. Not when you
  start it. STOP steps are ticked only in Finishing, step 2.

## Finishing the task

1. Run and read the output of the checks: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`.
   A change to the `Dockerfile`, `.dockerignore` or `next.config.ts`: also the checks of `docs/docker-images.md`.
2. Run the STOP steps you can run yourself and read their output: a command (`npm test`, a `curl` against
   `npm run dev`), a row in the database, the app with the `run` skill.
   - **Step you ran yourself and it passed**, doing exactly what the step says and seeing exactly what it says to
     see → tick it ✅ and keep its text, with how it was checked in front: `✅ (checked: curl) open …`.
   - **Step only the user can check**: how something looks or feels, on a phone, in a real mail, after a real login,
     or a step you could only do in part. Leave it 🔲 for the user.
   - **Changed code after a check passed**: run that check again before ticking it ✅.
3. Check the item ticks in `tasks.md`: every ✅ item still works after the checks of steps 1 and 2; one that a check
   broke goes back to 🔲 until it's fixed. Leave unfinished ones 🔲 and say why. **Leave the STOP steps for the user
   🔲**: only the user's test ticks them (see "After the report").
4. Update `specs.md` if the task changed or answered something there (open question → ✅).
   - **Work for a later task** (e.g. a rule you added that a later screen has to show) → add a 🔲 item to that task's
     list in `tasks.md`, after its other items: `- 🔲 <what to do> (<spec id or section>, from Task N)`. Point to the
     spec, don't copy the rule.
   - **Question for the user** (something only the user can decide, that doesn't block this task) → under this task's
     STOP, in a `⚠️ **Questions**` list, one 🔲 line per question:
     ```
     - ⚠️ **Questions**:
       - 🔲 <what you saw, and the question>
     ```
     A question that blocks this task is not written here: ask it (or report `BLOCKED`).
   - Only work and questions go into `tasks.md`: plain information stays in the report and the commit message.
5. Set the feature's line in `docs/features.md` to the new count (`tasks 3/5 🔲`; every task and STOP step ✅ →
   `done ✅`).
6. **Commit automatically, without asking**, as `CLAUDE.md` says: `npm version patch --no-git-tag-version` when the app changed, one
   `docs/tasks-log.md` entry, one commit on the current branch with the message `Feature NNN task N: <what it does>`
   (the same text as the log entry). Stage only the files this task touched (`git add <paths>`), `package.json` and
   `package-lock.json` included when bumped. No secrets, no `.env*` except `.env.example`. Don't push.
   - Checks failing: still commit the work, but say so in the message (`Feature NNN task N (WIP): …`) and in the
     report.
7. Report, then **stop**:
   - what was built
   - checks run, with their result
   - the STOP steps you ran yourself, with their output (e.g. "`npm test`: 14 tests pass")
   - the STOP steps left for the user to test, copied from `tasks.md`; none left → say "STOP checked, nothing for
     you to test"
   - the ⚠️ questions for the user, copied from `tasks.md`
   - the items added to later tasks
   - anything skipped or open
   - the task changed the MCP (a tool, an argument, a description, the cards page): end with `CLAUDE.md`'s big
     reminder to refresh the connector's tool list after the deploy

## After the report: STOP check with the user

The task is done only when every STOP step is ✅. ⚠️ questions are asked here too.

- **Every STOP step was checked by you and passed, and no ⚠️ question**: they're already ✅ in the task commit. Say
  the task is done, then stop.
- **⚠️ questions**: ask each one, one per message. Write the answer on its line: `- ✅ <question> → <answer>`. An
  answer that asks for work → a 🔲 item in the right task (or a fix now, as in step 3 below).
- Otherwise ask only about the steps still 🔲:

1. Ask about **one step at a time**: one message per STOP step, with the step's text, asking "ok, not ok, or not
   tested yet?", and wait for the answer before the next step.
2. **Ok** → tick that step ✅ in `tasks.md`.
3. **Not ok** → ask what they see, fix it (`superpowers:systematic-debugging` if the cause isn't obvious), rerun the
   checks, commit `Feature NNN task N: fix <what>` (version bump if the app changed, log entry), then ask again about the steps that
   aren't ✅ yet.
4. Repeat until every step is ✅, or the user says to stop for now (the rest stays 🔲, and the next `/sdd-implement-task`
   asks about them first).
5. All steps ✅: update the feature's line in `docs/features.md` if it changed, commit `tasks.md` as
   `Feature NNN task N: STOP checked` (version bump if the app changed, log entry). Then stop; the next task waits for the user.

## Running as a subagent (started by `sdd-implement-tasks`)

Same rules as above, with these changes, because nobody can answer you:

- **Ask nothing.** Anything you would ask (previous STOP steps not ✅, an open question, an unclear spec item) → stop
  and report `STATUS: BLOCKED` with the question.
- Do "Finishing the task" (steps 1 to 7), then end with the report below. **Skip "After the report"**: the
  orchestrator does the STOP check with the user.
- The report, in this format:

```
STATUS: DONE | NEEDS_USER | WIP | BLOCKED
Task: feature NNN, task N: <title>
Commit: <hash> <message>   (none if BLOCKED)
Built: <one line per item>
Checks: <command: result, one per line>
STOP checked by me: <step: output, one per line, or none>
STOP for the user: <steps copied from tasks.md, or none>
Questions for the user: <⚠️ questions copied from tasks.md, or none>
Added to later tasks: <Task M: item, one per line, or none>
MCP changed: yes | no
Open: <anything skipped, WIP or the blocking question, or none>
```

- `DONE`: every STOP step passed and is ✅, nothing for the user. `NEEDS_USER`: STOP steps or ⚠️ questions left for
  the user. `WIP`: a check failed (commit `… (WIP): …`). `BLOCKED`: you need an answer first.

## Red flags: stop and fix

| Thought | Do instead |
|---|---|
| "I'll start the next task, it's small" | Stop at the STOP. The user tests first. |
| "I'll tick all the items at the end" | Tick each one as soon as it works, so `tasks.md` shows progress. |
| "I'm starting this item, I'll tick it now" | Tick only once it works (tests pass or it runs). |
| "I'll ask about all the STOP steps in one message" | One step per message, one after the other. |
| "Tests can come after" | Logic is test first. |
| "This rule in CLAUDE.md / the spec doesn't apply here" | It does. Ask if it really blocks you. |
| "I'll add this small extra while I'm here" | Not in the task: note it under Later in the spec. |
| "Build fails but the feature works" | Not done. Fix it or report it as open. |
| "Tests and typecheck pass, the build will too" | Run `npm run build`: it catches what they don't (prerendering, env variables read at build time). |
| "I'll ask before committing" | Commit the task, then report. |
| "I'll bump the version / write the log later" | Both go in the task's commit. |
| "My command passed, I'll tick the whole STOP" | Tick only the steps it did and checked exactly. The rest stays 🔲 for the user. |
| "The user hasn't answered about the STOP, I'll start the next task" | Ask until every step is ✅ or the user says to stop for now. |
