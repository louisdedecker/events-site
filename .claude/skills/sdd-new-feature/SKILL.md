---
name: sdd-new-feature
description: Use when starting a new feature (methodology step 1), when the user says "new feature", "create a feature", "start a feature", or describes something new to build that has no folder in docs/features/ yet.
---

# New feature

Step 1 of `docs/project-methodology.md`: open the feature → its folder `docs/features/NNN-feature-name/`, its
`briefing.md` with the user's own explanation, and its line in `docs/features.md`. The user refines the briefing
afterwards; `/sdd-briefing-to-specs` turns it into a spec later.

This skill records what the user says. The analysis, the questions and the proposals come later (in the briefing
with 🔲 marks, or with `superpowers:brainstorming` when the user asks for it).

## Asking the user

Ask in plain chat text, **one question per message**, and wait for the answer before the next. (The user's
preference: no `AskUserQuestion` dialog, no numbered list of questions.)

## Read first

1. `CLAUDE.md` and `docs/project-methodology.md` (sections "Features" and "Features index").
2. `docs/features.md` and the folder names in `docs/features/`: the numbers taken, and whether this feature already
   exists (same idea under another name, or an unplanned idea in `docs/features/001-v1/tasks/` without a number).

## Steps

1. **Name**: ask "What's the name of the feature?". Already given in the request → use it, no question.
   - The folder name: the name in lowercase, without accents, words joined with `-` (kebab-case), short: `my artists`
     → `my-artists`. Say the folder name you'll use.
   - An existing feature or an unplanned idea with the same subject: say so, and ask whether to continue that one or
     create a new feature. An unplanned idea in `001-v1/tasks/` becomes this feature: its content goes into the
     briefing (see step 3), and the old file is removed in the same commit.
2. **Explanation**: ask "Explain the feature in a few sentences: what should it do, for whom, why?". Given in the
   request already → use it, no question. One follow-up question at most, only when the part is unclear (website,
   API, MCP, mobile app).
3. **Create** `docs/features/NNN-feature-name/briefing.md`:
   - **NNN**: the highest number in `docs/features/` + 1, 3 digits (`001-v1` exists → the first new one is `002`).
     A number is never reused.
   - content, in this shape:
     ```markdown
     # Feature NNN: <name>

     Part: <website | API | MCP | mobile app, several if needed>

     ## What it should do
     <the user's explanation, in their words: tidied into short bullets, nothing added, nothing dropped>

     ## Notes
     - <only what the user said beyond the explanation (examples, constraints, ideas); empty: leave the heading>
     ```
   - The user's own words need no ✅ / 🔲 mark (see "Validation marks" in the methodology): they are decided.
4. **Index**: add the feature's line at the bottom of `docs/features.md`:
   `- NNN · [<name>](features/NNN-feature-name/) · <part> · briefing 🔲`.
5. **Commit** as `CLAUDE.md` says: `npm version patch --no-git-tag-version`, one `docs/tasks-log.md` entry with a
   link to the folder, message = the log title: `Feature NNN: new feature, <name>`. Stage only the new folder,
   `docs/features.md`, `docs/tasks-log.md`, `package.json`, `package-lock.json` (and the removed idea file).
6. **Report**, then stop:
   - the folder and the link to `briefing.md`
   - next: the user completes the briefing (screens, examples, rules) when they want; then `/sdd-briefing-to-specs`
     (it asks about anything unclear before writing the spec)

## Red flags

| Thought | Do instead |
|---|---|
| "I'll add a few requirements to make the briefing complete" | Only the user's words. The spec step asks the questions. |
| "I'll ask about screens, data and edge cases now" | Name and explanation only. The rest is the briefing's job, later. |
| "Number 002 looks free" | Take the highest number in `docs/features/` + 1. |
| "Briefing done, I'll write the spec" | Stop. The user refines the briefing first. |
