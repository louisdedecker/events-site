# Project methodology

We follow the order of [GitHub Spec Kit](https://github.com/github/spec-kit)'s spec-driven development, without its CLI.
Like Spec Kit, every feature gets its own folder; each step produces a written output in it that feeds the next step.

## Where the files are

- `docs/features.md`: the index of every feature, one line each, with its status (see "Features index")
- `docs/features/NNN-feature-name/`: one folder per feature
  - `briefing.md`: the input, what the feature should do (step 1)
  - `wireframes.html` and `wireframes/`: its screens, clickable page and images, when it has some (steps 1 and 2)
  - `specs.md`: output of step 2
  - `tasks.md`: output of step 3
  - other files about this feature when needed: research, notes, sample code, decisions (`notes.md`, …)
- `docs/features/001-v1/`: everything written before this method, kept as it was:
  - `specs/`: the specs per part (API, website, MCP, mobile app, …); what becomes of them is still open 🔲
  - `tasks/`: the task documents (tasks 002 to 037, and ideas not planned yet, without a number)
- `docs/tasks-log.md`: one entry per thing done, for the whole project (see `CLAUDE.md`, "task log")
- project rules live in `./CLAUDE.md`; project skills in `./.claude/skills/`

## Features

### What gets a feature folder
- a feature: something new the user can see or do, or a change big enough to need a spec and several tasks
- **not** a small change (a colour, a typo, a fix in one place): no folder, no flow, only an entry in
  `docs/tasks-log.md`

### Numbering and names
- folder name: `NNN-feature-name`, 3 digits, lowercase, words joined with `-`: `002-my-artists`
- a new feature takes the highest existing number + 1; `001-v1` is the work done before this method, so the first new
  feature is `002`
- a number never changes, even when the name does; refer to a feature by its number: "feature 002"
- the old task documents keep their own numbers: "task 012" is a task document in `001-v1/tasks/`, "feature 002" is a
  folder
- no status emoji in the folder name: the status lives in `docs/features.md`, so a status change never renames a
  folder or breaks a link

### Features index
`docs/features.md` lists every feature, newest at the bottom, one line each:

```markdown
# Features
- 001 · [v1](features/001-v1/) · all parts · the work before this method, see its tasks
- 002 · [my artists](features/002-my-artists/) · website · tasks 2/5 🔲
- 003 · [google login](features/003-google-login/) · website · briefing 🔲
```

- line: number · link to the folder · part (website, API, MCP, mobile app) · status
- status: the step it is at (`briefing 🔲`, `specs 🔲`, `tasks 2/5 🔲`) or `done ✅` when every task and STOP step is ✅
- whoever creates a feature or changes its status updates its line **in the same commit**

## Validation marks in the briefing

- Every proposal in `briefing.md` that the user hasn't decided yet is marked 🔲 (not validated).
- Once the user validates it, it becomes ✅ (validated).
- Items the user wrote themselves need no mark: they are decided.
- Never write "to validate", "suggestion" or "proposed" as a status: use the marks.
- Step 2 (Spec) stops on every 🔲 item and asks the user to validate it, change it or drop it before writing the spec.

## Steps

1. **Analysis** (Spec Kit's `constitution`): understand the problem and make the big decisions → the feature folder,
   its `briefing.md` and its line in `docs/features.md` (skill: `/sdd-new-feature`; the user then completes the
   briefing).
2. **Spec** (`specify` + `clarify`): decide what the feature does, review it, approve it → `specs.md`
   (skill: `/sdd-briefing-to-specs`).
3. **Plan** (`plan` + `tasks`): pick the tech, set up accounts and keys, cut the work into tasks → `tasks.md`
   (skill: `/sdd-specs-to-tasks`).
4. **Cross-check** (`analyze`): check that the spec and the tasks agree (skill: `/sdd-cross-check-tasks`).
5. **Implement**: build it, one task at a time (skill: `/sdd-implement-task`, or `/sdd-implement-tasks` for several in a row,
   each in its own subagent). The risky parts come first.
6. **Review**: check the code against the spec.
7. **Verify**: check that everything really works.
8. **Ship**: release it to its users.

The principles in the spec and the rules in `CLAUDE.md` take the place of Spec Kit's constitution.

## Skills

Each step skill reads `CLAUDE.md`, this file and the feature's folder first, does its step, asks for approval, makes one
commit, then stops. Exception: `/sdd-implement-task` commits automatically when the task is done, without asking; the user
tests at the STOP afterwards, but only the STOP steps Claude Code couldn't check itself with a command, a `curl` or the
running app (the others are ticked ✅ with a `(checked: …)` mark).

- **Tests**: unit and database tests with Vitest; no end-to-end tests (no Playwright): the STOP steps the user tests
  by hand cover what you see on screen.
- **Questions**: the skills ask in plain chat text, one question per message, with the options and a recommendation.
- **Commit messages**: `Feature NNN: specs from briefing`, `Feature NNN: tasks from specs`,
  `Feature NNN task N: <what it does>`, so a feature's task never reads like an old task document ("task 013").

- **Commits**: the rules of `CLAUDE.md` ("commit after a series of decisions / tasks") apply, including the version
  bump with `npm version patch --no-git-tag-version` when the commit changes the app (not for docs or skills only), and the entry in `tasks-log.md`.

### Step skills (in `./.claude/skills/`)

All paths are inside the feature's folder `docs/features/NNN-feature-name/`.

| Step | Skill | Reads | Writes |
|---|---|---|---|
| 1. Analysis | `/sdd-new-feature` | `docs/features.md` | the folder, `briefing.md` (the user's explanation), the wireframes after a brainstorm, its line in `docs/features.md` |
| 2. Spec | `/sdd-briefing-to-specs` | `briefing.md`, the wireframes | `specs.md`, the wireframes (made or updated) |
| 3. Plan | `/sdd-specs-to-tasks` | `specs.md` | `tasks.md` |
| 4. Cross-check | `/sdd-cross-check-tasks` | `specs.md`, `tasks.md` | a report, then the fixes the user picks |
| 5. Implement | `/sdd-implement-task` | one task in `tasks.md` | the code, ✅ in `tasks.md`, one commit |
| 5. Implement (several) | `/sdd-implement-tasks` | all open tasks of a feature (asked, then confirmed) | one subagent and one commit per task; the STOP steps tested at the end (or at each task, when asked) |

### Helper skills (in `./.claude/skills/`, loaded by `/sdd-implement-task`)

- `codebase-design`: designing modules and their interfaces.
- `html-wireframe`: drawing a feature's screens; loaded by `/sdd-new-feature` and `/sdd-briefing-to-specs` instead. Copied
  from [plannotator/effective-html](https://github.com/plannotator/effective-html) (MIT), commit `5ce160a`.
- `vercel-react-best-practices`: performance rules for React and Next.js code.
- `web-design-guidelines`: review of UI code (accessibility, interface rules).

### Built-in skills for the other steps

From the **superpowers** plugin (MIT, by Jesse Vincent), enabled for this project in `.claude/settings.json`
(`enabledPlugins`): whoever opens the repo in Claude Code is offered the plugin, and it keeps updating. Not copied
into the repo.

- 1. Analysis: `superpowers:brainstorming`.
- 5. Implement: `superpowers:test-driven-development`, `superpowers:systematic-debugging`.
- 6. Review: `/code-review`, `/simplify`, `web-design-guidelines`.
- 7. Verify: `run`, `superpowers:verification-before-completion`.
- 8. Ship: `superpowers:finishing-a-development-branch`.

## Open

- 🔲 what becomes of the spec files in `docs/features/001-v1/specs/` (keep as an overview, or drop): decided later
- 🔲 the ideas not planned yet in `001-v1/tasks/` (no number, e.g. `google login.md`): each becomes a feature folder
  when it gets planned
