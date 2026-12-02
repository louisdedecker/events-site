# Issue tracker: `documentation/tasks/`

Issues, specs and tickets for this repo are the task documents in `documentation/tasks/`. There is no `.scratch/` folder
and no GitHub Issues. The rules in `CLAUDE.md` ("# TASKS") win over a skill's own template.

## Conventions

- **One file per spec and one file per ticket**, all directly in `documentation/tasks/` (no subfolders)
- **Name**: `[number] - [status emoji] - [task name].md`; the number is the highest existing one + 1, status 🔲 or ✅.
  Raw ideas and requests that aren't planned yet have no number and no emoji: `[task name].md`
- **Refer** to a spec or ticket by its number only ("task 034"), never by its full filename
- **Triage state**: a `Triage: <label>` line under the title (labels: `triage-labels.md`), plus the category
  (`Category: bug` or `Category: enhancement`) when `/triage` sets one
- **Parent spec**: a `Spec: task NNN` line under the title of each ticket
- **Blocking**: a `Blocked by: task NNN, task NNN` line under the title. A ticket is unblocked when each of them is ✅
- **Status**: a `# Status` section with the acceptance criteria, each 🔲 or ✅
- **Comments** (triage notes, agent briefs, …): at the bottom, under `# Comments`
- **Log**: one entry per run in `documentation/tasks/tasks_log.md`

## Writing a spec or ticket

Use the skill's template, and add what `CLAUDE.md` ("# FOREWORD") asks for: a high-level overview, then the
implementation in more depth, with sample code where it helps to learn. This replaces the skills' "no code snippets" rule.

## When a skill says "publish to the issue tracker"

Create the file in `documentation/tasks/`. For several tickets, take the numbers in dependency order (blockers first).

## When a skill says "fetch the relevant ticket"

Find it by number: `ls documentation/tasks/ | grep '^034'`, then read the whole file and the spec it points to.

## When a skill says "close" or "resolve"

- **Done**: set every item in `# Status` to ✅, rename the file from 🔲 to ✅ and update every link to it
- **`wontfix`**: set `Triage: wontfix` and write the reason under `# Comments`. The file stays 🔲 (nothing was built),
  and counts as closed because of its label

## Wayfinding operations

Used by `/wayfinder`.

- **Map**: one numbered task document (Notes / Decisions so far / Fog)
- **Child ticket**: one numbered task document with `Map: task NNN` and
  `Type: research | prototype | grilling | task` under the title, the question in the body
- **Blocking**: the `Blocked by:` line above
- **Frontier**: the map's tickets that are 🔲, unblocked and unclaimed; lowest number first
- **Claim**: add a `Claimed: yes` line and save before any work
- **Resolve**: write the answer under `# Answer`, close it as done (above), then add a pointer (gist + task number) to
  the map's "Decisions so far"
