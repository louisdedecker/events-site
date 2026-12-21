---
name: sdd-implement-tasks
description: Use when building several tasks from a feature's tasks.md in a row (methodology step 5), when the user says "implement tasks", "run the tasks", "implement tasks N to M", "do the next tasks" or "build the rest of this feature". Runs each task in its own subagent with sdd-implement-task, one after another.
---

# Implement several tasks in a row

Step 5 of `docs/project-methodology.md`, for more than one task. This session is the **orchestrator**: it never builds anything itself. Each task runs in its own subagent with the `sdd-implement-task` skill, so every task gets a fresh context and this session only keeps the reports.

One task at a time: wait for a subagent to finish before starting the next one. Two in parallel would share
`tasks.md` and git, so they always run one after the other.

Paths without `docs/` in front are inside the feature's folder `docs/features/NNN-feature-name/`. Which feature: the
one the user names. None named → **always ask first**, before reading or asking anything else, and suggest the
**latest** feature (highest number) whose `tasks.md` still has open tasks (a 🔲 item or STOP step; `tasks …🔲` in
`docs/features.md`); name the other candidates too. Feature 001 (the old work) only when the user names it. Never pick
one silently, even when only one fits.

Ask the user in plain chat text, **one question per message**, with the options and a recommendation, and wait for
the answer (the user's preference: no `AskUserQuestion` dialog, no numbered list of questions).

## Read first

1. `CLAUDE.md` and `docs/project-methodology.md`.
2. `.claude/skills/sdd-implement-task/SKILL.md`: the rules every subagent follows. Don't repeat them here, don't override them.
3. `tasks.md`: only to find the tasks and their STOP steps. The spec and the code are the subagent's job.

## Before the first task

- **Scope**: what the user asked for ("tasks 6 to 9", "until something needs me"). Nothing said → **all the open tasks** of the feature (every task with a 🔲 item), in order.
- **When to test the STOPs**: **always at the end** of the run (the user's rule, see "STOPs at the end"). Never ask about it, never pause at a task's STOP.
- **Confirm the plan**: once the feature is known, ask once, before the first task, naming the feature and the tasks, e.g. "Feature 002 responsive design: tasks 1 to 5. Ok?". The user can change the scope. Start only after the yes. The user already named the feature and the tasks ("build all of feature 008") → no question, start.
- **Clean start**: `git status` shows no uncommitted changes. Something there (e.g. another session working) → say so and ask before starting.
- **Previous task**: its STOP steps still 🔲 → ask the user about them first, as in `sdd-implement-task` ("Before writing code"), in this session.
- List the tasks you plan to run as todos.

## For each task

### 1. Start the subagent

Start one subagent (`Agent` tool, general-purpose) with this prompt, filled in:

> Implement **task N** of feature NNN (`docs/features/NNN-feature-name/tasks.md`), following the project skill `sdd-implement-task` (`.claude/skills/sdd-implement-task/SKILL.md`). You run as a subagent of `sdd-implement-tasks`: follow its section "Running as a subagent". Finish with the report in the format that section gives.

Give it nothing else from this session: the skill and the docs are its brief. One exception, always add:

> The user chose to test all STOP steps at the end of this run. STOP steps of earlier tasks that are still 🔲 are not a reason to block: note them under "Open" and go on.

### 2. Check the report, don't just trust it

- `git log -1` shows a commit `Feature NNN task N: …` (or `… (WIP): …`), with `package.json` / `package-lock.json`
  (the version bump, when the task changed the app) and a new `docs/tasks-log.md` entry.
- `git status` is clean.
- The task's items in `tasks.md` are ✅, and the STOP steps the subagent says it ran are ✅.
- Items under "Added to later tasks" are in those tasks' lists, marked `(from Task N)`; items `(from Task K)` in this task's list are ✅ like the others. Questions under "Questions for the user" are in the task's `⚠️ **Questions**` list. Missing → treat it as a mismatch.

Something doesn't match → treat it as a pause and tell the user what's off.

### 2b. Record the agent's time

- Take the subagent's duration from its completion notification (`duration_ms`), rounded to whole minutes.
- In `tasks.md`, add a line right after the task's STOP steps: `- ⏱️ Agent time: 6 min`.
- A fix subagent for the same task → add its time to the same line: `- ⏱️ Agent time: 6 min (+ 3 min fix)`.
- No commit of its own: it goes in the next commit of this session (`STOP checked`, the next task's check, or the
  final report's commit `Feature NNN: agent time`, with a log entry (no version bump: docs only)).

### 3. Decide after each task

| Report | What to do |
|---|---|
| `STATUS: DONE`, "nothing for you to test", not the last task of the feature, still in scope | Go on: start the next task. Say one line about it ("Task 6 done, STOP checked by tests. Starting Task 7."). |
| `STATUS: NEEDS_USER` (STOP steps to test by hand) | No pause: see "STOPs at the end". |
| `STATUS: WIP` (a check failed) | **Pause**: show what failed, ask whether to fix it now (a fix subagent) or stop. |
| `STATUS: BLOCKED` (open question, unclear spec, previous step not ok) | **Pause**: ask the user the subagent's question. With the answer, start a new subagent for the same task, and put the answer in its prompt. |
| Last task of the feature | **Pause** even if everything passed: the user looks at the whole feature. |
| Scope reached, or no 🔲 task left | **Stop**: final report. |

### STOPs at the end

Always (the user's rule): the STOP steps of every task are tested together, at the end of the run. Changes to the table above:

- `NEEDS_USER` → no pause: add the task's STOP steps and ⚠️ questions to a list, say one line ("Task 8 done, 4 STOP steps and 1 question kept for the end. Starting Task 9."), go on.
- Last task of the feature → no pause.
- `WIP` and `BLOCKED` → still pause: a failed check or an open question can't wait.
- Scope reached, or no 🔲 task left → run the STOP check (step 4) for every collected task, oldest first, one step at a time as in step 4. Fixes and `Task N: STOP checked` commits as in step 4. A fix for an early task may touch later tasks' code: the fix subagent reruns all checks.

### 4. STOP check (in this session)

The subagent can't ask the user anything, so this session does `sdd-implement-task`'s "After the report" with the user:

1. Show the steps left for the user, copied from the report.
2. Ask about **one step at a time**: one message per STOP step, with the step's text, asking "ok, not ok, or not tested yet?", and wait for the answer before the next. Then the task's ⚠️ questions, also one per message. Write each answer on its line in `tasks.md` (`- ✅ <question> → <answer>`); an answer that asks for work → a 🔲 item in the right task (or a fix subagent, as in 4).
3. **Ok** → tick those steps ✅ in `tasks.md`, update the feature's line in `docs/features.md`, commit `Feature NNN task N: STOP checked` (version bump if the app changed, log entry), go on with the next task (if in scope).
4. **Not ok** → ask what they see, then start a **fix subagent**: "Feature NNN task N: the user reports <what they see> on STOP step <step>. Fix it following `sdd-implement-task` (`superpowers:systematic-debugging` if the cause isn't obvious), rerun the checks, commit `Feature NNN task N: fix <what>`, report as in 'Running as a subagent'." Then ask again.
5. **Not tested yet** → stop here. The next run asks about them first.

## Final report

- tasks done, one line each, with their commit
- STOP steps the subagents checked themselves
- STOP steps still 🔲 for the user, per task
- ⚠️ questions still 🔲 for the user, per task
- anything WIP, blocked or skipped
- the next task to run
- a subagent reported `MCP changed: yes` → end with `CLAUDE.md`'s big reminder to refresh the connector's tool list after the deploy

## Red flags: stop and fix

| Thought | Do instead |
|---|---|
| "This task is small, I'll build it here" | Never build in this session. Start a subagent. |
| "I'll start two subagents to go faster" | One at a time. They share `tasks.md` and git. |
| "The report says done, next one" | Check the commit, `git status` and the ✅ first. |
| "The subagent has a question, I'll guess the answer" | Ask the user. |
| "The user didn't answer the STOP question, I'll go on" | Pause until they answer or say to stop. |
| "I'll pass my notes and context to the subagent" | Only the prompt above (plus the user's answer or bug report). The skill is its brief. |
| "Feature done, everything passed, keep going" | Pause: the user looks at the feature first, in the final STOP check. |
| "Only one feature has open tasks, I'll take it" | Ask which feature first, suggesting it. |
| "The default plan is clear, I'll just start" | Confirm the plan (feature, tasks) and wait for the yes, unless the user already named both. |
| "This task's STOP is important, I'll pause for it" | STOPs always at the end. Only `WIP` and `BLOCKED` pause. |
