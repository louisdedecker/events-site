---
name: sdd-briefing-to-specs
description: Use when turning a feature's briefing.md into its specs.md (methodology step 2, Spec Kit's specify + clarify), when the user says "write the spec", "briefing to specs", "create specs.md" for a feature, or after a briefing changed and its spec must follow.
---

# Briefing to specs

Step 2 of `docs/project-methodology.md`: decide what the feature does, review it, approve it → the feature's
`specs.md`.

The spec says **what** the feature does and **why**, not how it is built: no file names in code, no libraries, no
task list (that's step 3).

## The feature folder

Every path below is inside the feature's folder `docs/features/NNN-feature-name/` (the **feature folder**).
Which feature: the one the user names ("feature 002"). None named → **always ask first**, before reading or
asking anything else, and suggest the **latest** feature (highest number) whose `briefing.md` has a brainstorm
(a "From the brainstorm" section) and whose folder has no `specs.md` yet; name the other candidates too (at
`briefing 🔲` or `specs 🔲` in `docs/features.md`). Never pick one silently, even when only one fits. Once the user answers, name the feature
(number + name) in your first message.

## Asking the user

Ask in plain chat text, **one question per message**: the context, the options, a recommendation; then wait for the
answer before the next question. (The user's preference: no `AskUserQuestion` dialog, no numbered list of questions.)
Write each answer into the document as soon as it's given.

## Read first, in this order

1. `CLAUDE.md`: project rules, md styling, links to the other docs.
2. `docs/project-methodology.md`: where this step sits and what comes after it.
3. `briefing.md`: the input. Read all of it.
4. Every doc the briefing or `CLAUDE.md` links to (`docs/project-documentation.md`, the part specs in
   `docs/features/001-v1/specs/`, …): only for constraints the spec must respect.
5. `specs.md` if it exists: update it, don't start over. Keep ids that already exist.

## Validate 🔲 items first (stop here)

- List every 🔲 item in the briefing (see "Validation marks" in `docs/project-methodology.md`).
- **Ask the user** about each one (see "Asking the user"): validate, change, or drop. Write the spec only once
  every item has an answer.
- Record the answers in the briefing, and only the marks:
  - validated → ✅
  - changed → rewrite the item as the user said, ✅
  - dropped → remove the item
- An item the user wants to leave open stays 🔲 and goes to **Open questions** in the spec.

## Clarify before writing

- List what the briefing leaves open or contradicts: missing behaviour, empty states, error cases, limits, logged in
  vs logged out, the three languages (EN / FR / NL).
- Ask the user, one question at a time, with a recommended answer for each.
- What the user doesn't settle goes to **Open questions** in the spec. Never decide it silently.
- Something the user pushes back to later during this step goes under **Later** in the spec.

## Write `specs.md`

Follow the md styling in `CLAUDE.md` (bullets, 🔲/✅ for statuses). Sections, in this order:

1. **Goal**: what the feature is for and who uses it, in a few bullets.
2. **Principles**: the rules every part of the feature must follow, from the briefing, `CLAUDE.md` and the linked
   docs (e.g. the tech stack, the one `EventCard`, analytics on every clickable element). Include the rules hidden in
   details, such as how data is stored: later steps only see what's listed here.
3. **Requirements**:
   - Must table: `| # | Feature | Details |`, ids `M1`, `M2`, …
   - Should table: same shape, ids `S1`, `S2`, …
   - Each row is testable: someone can say "done" or "not done".
   - Always one Must for analytics: Umami events for every element under **Actions** and every action that matters
     (`CLAUDE.md` "# ANALYTICS"), also when an older briefing has no `Analytics:` line. Only a feature without any
     web page (API or MCP only) has none.
4. **Screens**: one section per screen (or per part of a screen the feature changes):
   - starts with the wireframe: its image inline, which opens the same screen in the clickable prototype
     (`[![what it shows](wireframes/main.png)](wireframes.html#main)`); say so once at the top of the section. Step 3
     only reads the spec, so the layout must be here.
   - no wireframe yet, or a decision of this step changes one: make or update the page and its images as step 4 of
     `/sdd-new-feature` says ("Screens", `.claude/skills/sdd-new-feature/SKILL.md`)
   - a wireframe the user hasn't validated yet (🔲 or missing in the briefing): show it, one screen per message, and
     ask, **before writing the spec**; write the answer into the briefing
   - then these sub-headers, in this order:
     - **Content**: what's on the screen, area by area (texts, counters, indicators).
     - **Actions**: every element the user can act on (button, link, card, toggle, dropdown, filter, search, dialog
       button), one bullet each: **element** (how: click, type, …) → what happens, with the requirement id.
       Nothing clickable in the wireframe may be missing here: each one later records an analytics event.
     - **States and messages**: empty, loading, logged-out and error states, dialogs, messages, with their exact
       texts (English; the FR / NL texts come with the build).
   - a dialog or form with its own buttons gets its own screen section.
5. **Data**: what is stored and where, at the level of the briefing (tables, what each holds).
6. **Limits and edge cases**: sizes, counts, duplicates, failures.
7. **Open questions**: one bullet each, with 🔲 until answered.
8. **Later**: ideas and features pushed back during this step, one bullet each. Not built by this feature.

## Rules

- Everything in the spec traces back to the briefing or to an answer from the user. Nothing invented.
- Briefing wording that is unclear: rewrite it clearly, keep the meaning.
- One requirement per row. A long briefing bullet becomes several rows.
- The briefing stays as it is, except the 🔲 → ✅ marks, the changes the user asked for during validation, and its
  `## Screens` section (wireframes made or changed in this step).

## Finish

1. Report:
   - number of Musts, Shoulds, open questions
   - what you changed from the briefing's wording and why
   - the open questions that block step 3
2. Ask the user to review and approve the spec. Fix what they point out.
3. Once approved: set the feature's line in `docs/features.md` to `tasks 🔲`, then commit as `CLAUDE.md` says
   (version bump if the app changed, `docs/tasks-log.md` entry, message = the log title): `Feature NNN: specs from briefing`.
   Then stop: step 3 (Plan) is a separate run.

## Red flags

| Thought | Do instead |
|---|---|
| "The briefing doesn't say, I'll pick something sensible" | Ask, or put it under Open questions. |
| "I'll mention the library / file structure in code" | Not here: that's step 3. |
| "This idea is easy, I'll add it as a Should" | Only what the briefing or the user asks for. Ideas go under Later. |
| "I'll fix the briefing while I'm at it" | Leave the briefing alone; note the difference in the report. |
| "These 🔲 items look fine, I'll treat them as validated" | Ask. Only the user turns 🔲 into ✅. |
| "I'll ask all my questions at once" | One question per message, wait for the answer. |
| "The briefing has the wireframes, the spec can just describe the screens" | Put each wireframe's image and link in Screens, updated to the answers. |
| "The button is obvious, no need to list it under Actions" | List it: every clickable element gets its bullet, with what it does. |
| "Spec is written, I'll start the tasks" | Stop. The user approves first. |
