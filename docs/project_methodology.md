# Project methodology

We follow the order of [GitHub Spec Kit](https://github.com/github/spec-kit)'s spec-driven development, without its CLI.
Like Spec Kit, every feature gets its own folder; each step produces a written output in it that feeds the next step.

## Where the files are

- `docs/features.md`: the index of every feature, one line each, with its status (see "Features index")
- `docs/features/NNN-feature-name/`: one folder per feature
  - `briefing.md`: the input, what the feature should do (step 1)
  - `specs.md`: output of step 2
  - `tasks.md`: output of step 3
  - other files about this feature when needed: research, notes, sample code, decisions (`notes.md`, …)
- `docs/specs/`: the specs per part (API, website, mobile app), written before this method; what becomes of them is
  still open 🔲
- `docs/tasks/`: the task documents written before this method (tasks 001 to 037) and `tasks_log.md`; they stay as
  history, they are not moved into `docs/features/`
- project rules live in `./CLAUDE.md`; project skills in `./.claude/skills/`

## Features

### What gets a feature folder
- a feature: something new the user can see or do, or a change big enough to need a spec and several tasks
- **not** a small change (a colour, a typo, a fix in one place): no folder, no flow, only an entry in
  `docs/tasks/tasks_log.md`

### Numbering and names
- folder name: `NNN-feature-name`, 3 digits, lowercase, words joined with `-`: `038-my-artists`
- numbers continue the series of `docs/tasks/`: the first feature is `038`, then the highest existing number + 1
  - one series for the whole project: "012" is always task 012, never also feature 012
- a number never changes, even when the name does; refer to a feature by its number: "feature 038"
- no status emoji in the folder name: the status lives in `docs/features.md`, so a status change never renames a
  folder or breaks a link

### Features index
`docs/features.md` lists every feature, newest at the bottom, one line each:

```markdown
# Features
- 038 · [my artists](features/038-my-artists/) · website · tasks 2/5 🔲
- 039 · [google login](features/039-google-login/) · website · briefing 🔲
- 040 · [results per page](features/040-results-per-page/) · website · done ✅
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
   its `briefing.md` and its line in `docs/features.md`.
2. **Spec** (`specify` + `clarify`): decide what the feature does, review it, approve it → `specs.md`
   (skill: `/briefing-to-specs`).
3. **Plan** (`plan` + `tasks`): pick the tech, set up accounts and keys, cut the work into tasks → `tasks.md`
   (skill: `/specs-to-tasks`).
4. **Cross-check** (`analyze`): check that the spec and the tasks agree (skill: `/cross-check-tasks`).
5. **Implement**: build it, one task at a time (skill: `/implement-task`, or `/implement-tasks` for several in a row,
   each in its own subagent). The risky parts come first.
6. **Review**: check the code against the spec.
7. **Verify**: check that everything really works.
8. **Ship**: release it to its users.

The principles in the spec and the rules in `CLAUDE.md` take the place of Spec Kit's constitution.

## Skills

Each step skill reads `CLAUDE.md`, this file and the feature's folder first, does its step, asks for approval, makes one
commit, then stops. Exception: `/implement-task` commits automatically when the task is done, without asking; the user
tests at the STOP afterwards, but only the STOP steps an E2E test can't cover (the others are ticked ✅ with an
`(E2E: …)` mark).

- **Commits**: the rules of `CLAUDE.md` ("commit after a series of decisions / tasks") apply, including the version
  bump with `npm version patch --no-git-tag-version` before each commit, and the entry in `tasks_log.md`.

### Step skills (in `./.claude/skills/`)

All paths are inside the feature's folder `docs/features/NNN-feature-name/`.

| Step | Skill | Reads | Writes |
|---|---|---|---|
| 2. Spec | `/briefing-to-specs` | `briefing.md` | `specs.md` |
| 3. Plan | `/specs-to-tasks` | `specs.md` | `tasks.md` |
| 4. Cross-check | `/cross-check-tasks` | `specs.md`, `tasks.md` | a report, then the fixes the user picks |
| 5. Implement | `/implement-task` | one task in `tasks.md` | the code, ✅ in `tasks.md`, one commit |
| 5. Implement (several) | `/implement-tasks` | the next tasks in `tasks.md` | one subagent and one commit per task; pauses when the user has to test or answer |

### Helper skills (in `./.claude/skills/`, loaded by `/implement-task`)

- `codebase-design`: designing modules and their interfaces.
- `vercel-react-best-practices`: performance rules for React and Next.js code.
- `web-design-guidelines`: review of UI code (accessibility, interface rules).

### Built-in skills for the other steps

- 1. Analysis: `superpowers:brainstorming`.
- 5. Implement: `superpowers:test-driven-development`, `superpowers:systematic-debugging`.
- 6. Review: `/code-review`, `/simplify`, `web-design-guidelines`.
- 7. Verify: `run`, `superpowers:verification-before-completion`.
- 8. Ship: `superpowers:finishing-a-development-branch`.

## Open

- 🔲 what becomes of the spec files in `docs/specs/` (keep as an overview, or drop): decided later
- 🔲 the step skills still name `docs/briefing.md`, `docs/specs.md`, `docs/tasks.md`, a pre-commit hook for the
  version and the main flows of another app (home, import, swap, crop, export): they must be adapted to this file
