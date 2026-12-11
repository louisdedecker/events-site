---
name: sdd-cross-check-tasks
description: Use when checking that a feature's tasks.md covers every requirement in its specs.md (methodology step 4, Spec Kit's analyze), when the user says "cross-check", "analyze", "are all the musts covered", "does the plan match the spec", or after a spec or tasks.md changed.
---

# Cross-check the spec against the tasks

Step 4 of `docs/project-methodology.md`. It checks the **docs**, not the code: checking the code against the spec is
the later Review step.

**Read-only first.** The report comes before any edit. Fixes are made only after the user says which ones.

## The feature folder

Every path below without `docs/` in front is inside the feature's folder `docs/features/NNN-feature-name/` (the
**feature folder**). Which feature: the one the user names ("feature 002"); none named → the one `docs/features.md`
shows at `tasks …🔲`; several or none → ask.

## Read first, in this order

1. `CLAUDE.md`: project rules, md styling, links to the other docs.
2. `docs/project-methodology.md`: where this step sits and what comes before and after it.
3. `specs.md`: principles, every Must and Should, the screens (actions, texts, empty and error states), data, limits,
   open questions, Later.
4. `tasks.md`: every task, its 🔲/✅ items and its STOP.
5. `docs/project-documentation.md` and every doc `CLAUDE.md` or the spec links to: for the decided tech and
   constraints.
6. `git status`: are `tasks.md` or `specs.md` changed and not committed (a task in progress)?

## Check

- **Every Must has a task item that builds it.** A mention in passing is not coverage: the item must say what gets
  built. A Must split over several tasks: every part has a home.
- **Every detail in the Must's row and in its screen section** (messages, empty states, logged-out state, limits,
  "on failure…") has a task item or is clearly part of one.
- **Shoulds:** all listed in "After the line", in the spec's order.
- **Tests:** logic has unit test items; queries have database test items. No end-to-end test items.
- **Analytics:** every element under **Actions** in the spec has an event in a task's analytics item (name, where,
  data), named in kebab-case after what the user did; no event sends an e-mail, a user id or a token
  (`CLAUDE.md` "# ANALYTICS").
- **Rules of `CLAUDE.md`:** one `EventCard` for every list of events, shadcn/ui controls, lucide icons, the brand
  colour through `primary`, texts in EN / FR / NL, the docs to update in the same task.
- **Task shape:** every task lists its spec ids, has a STOP the user can test by hand, and is small enough for one
  run. Setup comes first when the feature needs it; the risky core comes before the tasks that use it.
- **Reverse:** a task item with no spec behind it (scope creep), or an id that doesn't exist or points at the wrong
  requirement.
- **Conflicts:** a task that goes against a principle in the spec, a rule in `CLAUDE.md`, or a decision in a linked
  doc.
- **Stale spec:** a ✅ task that answered or changed something the spec still describes the old way (an open question
  still 🔲, a section to update).

## Report

Exactly this shape:

1. **Must table:** `| # | Feature | Task(s) | Status |` for every Must, status one of:
   - ✅ built (task item ✅)
   - 🔲 planned (task item 🔲)
   - ⚠️ partial: say which part has no home
   - ❌ no task
2. **Should line:** one line per Should with its place in "After the line", or "missing".
3. **Other findings:** analytics, rules, task shape, scope creep, wrong ids, conflicts, stale spec, each with
   file:line and a one-line proposed fix.
4. **Verdict:** "All Musts covered" or the number of gaps.

## After the report

- Wait for the user to choose which fixes to make.
- `tasks.md` or `specs.md` has uncommitted changes from a task in progress: leave them for now. The fixes wait until
  that task's commit, then go in their own commit, so the task stays one commit.
- Otherwise: make the chosen fixes, then commit as `CLAUDE.md` says (version bump if the app changed, `docs/tasks-log.md` entry,
  message = the log title): `Feature NNN: cross-check, <what changed>`.
- Then stop. Next step is `/sdd-implement-task`.

## Red flags

| Thought | Do instead |
|---|---|
| "I'll fix this gap in tasks.md while I'm at it" | Report first, the user chooses. |
| "The id is mentioned in a task, so it's covered" | Check the item builds what the spec row says, every part of it. |
| "Let me check the code too" | Not here: that's the Review step. |
| "This Must isn't worth it, I'll drop it" | Not your call: report it, the user moves it to Later in the spec or not. |
