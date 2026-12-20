---
name: sdd-new-feature
description: Use when starting a new feature (methodology step 1), when the user says "new feature", "create a feature", "start a feature", or describes something new to build that has no folder in docs/features/ yet.
---

# New feature

Step 1 of `docs/project-methodology.md`: open the feature → its folder `docs/features/NNN-feature-name/`, its
`briefing.md` with the user's own explanation, and its line in `docs/features.md`. The user refines the briefing
afterwards; `/sdd-briefing-to-specs` turns it into a spec later.

Two ways, the user picks: **record** their explanation as it is, or **brainstorm** it first with
`superpowers:brainstorming` (questions, approaches), its result written into the briefing.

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
     briefing (see step 4), and the old file is removed in the same commit.
2. **Brainstorm?** Ask "Do you want to brainstorm this feature first? (yes / no)". Recommend **yes** for a vague
   idea, **no** when the user already knows what they want.
3. **Explanation**: ask "Explain the feature in a few sentences: what should it do, for whom, why?". Given in the
   request already → use it, no question. This is the briefing's input in both ways.
   - **No brainstorm**: one follow-up question at most, only when the part is unclear (website, API, MCP, mobile
     app). Then step 4.
   - **Brainstorm**: run `superpowers:brainstorming` with the explanation as the user's starting point (they've
     already said what they want: build on it, don't ask it again). Its conversation as usual: one question at a
     time, then the approaches for the user to pick. These project rules replace its ending (`CLAUDE.md`'s rules win
     over any skill):
     - no `docs/superpowers/specs/` design doc: the result goes into the briefing (step 4)
     - no `superpowers:writing-plans` afterwards: the next step stays `/sdd-briefing-to-specs`
4. **Create** `docs/features/NNN-feature-name/briefing.md`:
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
   - **After a brainstorm**, add before `## Notes`:
     ```markdown
     ## From the brainstorm
     - ✅ <what the user decided or answered during the brainstorm>
     - 🔲 <a proposal of yours the user didn't decide>

     ### Approaches
     - ✅ <the approach the user picked>: <what it means, its trade-offs>
     - 🔲 <another approach, kept for the spec step>: <trade-offs>
     ```
     `/sdd-briefing-to-specs` asks the user about every 🔲 before writing the spec.
   - **Screens**, when a brainstormed feature has something to see or click: add `## Screens` before `## Notes`, and let
     the user validate it:
     - first the list of the screens the feature adds or changes: `| | Screen | What it is for |`, with ✅ / 🔲
     - draw them with the `html-wireframe` skill (call it by name), in **one page for the whole feature**:
       `wireframes.html` in the feature folder, self-contained, with a menu to switch between the screens (`#main`, …),
       made-up data, and the main clicks working. Layout already decided → one direction, not several; a status
       colour that means something may stay. A screen that exists already: start from its wireframe in an earlier
       feature's folder, or else from the page as it is on the site
     - build `!shot` into the page: `#main!shot` shows the screen `main` without the page's own menu, for the
       screenshots. The page's script, run at load and on `hashchange`:
       ```js
       const [screen, shot] = (location.hash.slice(1) || "main").split("!");
       document.body.classList.toggle("shot", shot === "shot"); // CSS: body.shot nav.review { display: none; }
       document.querySelectorAll("[data-screen]").forEach((s) => (s.hidden = s.dataset.screen !== screen));
       ```
     - create `wireframes/` in the feature folder, take one screenshot per screen in it (`wireframes/<screen>.png`),
       look at each one, and fix what is wrong. Take them again whenever the page changes:
       ```bash
       "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars \
         --user-data-dir=<a temporary folder> --window-size=1280,760 --screenshot="<full path>/wireframes/main.png" \
         "file://<full path, spaces as %20>/wireframes.html#main!shot"
       ```
     - in the briefing: the line "**Click an image to open that screen in the clickable prototype**" with a link to
       `wireframes.html`, then one section per screen: its image inline, which links to the same screen in the page
       (`[![what it shows](wireframes/main.png)](wireframes.html#main)`), and a few bullets on what the user can do there
     - open the page in the user's browser (`open`), and ask about **one screen per message**: validate or change it; a
       screen becomes ✅ once the user agrees with it
   - **Legal / about page**: does the feature change what the site does or doesn't do, what it stores about a visitor
     (account, e-mail, IP address, cookies, browser storage, statistics), how long, or which outside service receives
     data (mail, analytics, player, AI…)? Then add under `## Notes`:
     `- Legal: update the legal / about page (EN, FR, NL) in this feature: <what changes>`. The spec and the tasks
     carry it on as a requirement. No such change: no line.
   - **Analytics**: every new feature records Umami events (`CLAUDE.md` "# ANALYTICS"). Always add under `## Notes`:
     `- Analytics: add Umami events for every clickable item and every action that matters in this feature`. The spec
     and the tasks carry it on as a requirement; the tasks name the events. A feature without any web page (API or
     MCP only: the tracker runs in a browser): `- Analytics: no Umami events, this feature has no web page`.
   - The `Legal:` and `Analytics:` lines are the only things you may add to the user's words.
5. **Index**: add the feature's line at the bottom of `docs/features.md`:
   `- NNN · [<name>](features/NNN-feature-name/) · <part> · briefing 🔲`.
6. **Commit** as `CLAUDE.md` says (docs only: no version bump), one `docs/tasks-log.md` entry with a
   link to the folder, message = the log title: `Feature NNN: new feature, <name>`. Stage only the new folder,
   `docs/features.md`, `docs/tasks-log.md` (and the removed idea file).
7. **Report**, then stop:
   - the folder and the link to `briefing.md`
   - next: the user completes the briefing (screens, examples, rules) when they want; then `/sdd-briefing-to-specs`
     (it asks about anything unclear before writing the spec)

## Red flags

| Thought | Do instead |
|---|---|
| "I'll add a few requirements to make the briefing complete" | Only the user's words. The spec step asks the questions. |
| "I'll ask about screens, data and edge cases now" | Without a brainstorm: name and explanation only. The spec step asks the rest. |
| "The idea is clear, I'll skip the brainstorm question" | Ask it: the user picks. Recommend no when the idea is clear. |
| "Brainstorm done, I'll write its design doc and the plan" | The result goes into `briefing.md`; then stop. |
| "The legal page can be updated later" | Write the `Legal:` line in the briefing now, so the spec and tasks include it. |
| "A quick ASCII sketch is enough for the screens" | Draw them in `wireframes.html` with `html-wireframe`, with their screenshots. |
| "Analytics is for the tasks step" | Write the `Analytics:` line in every briefing, so the spec and tasks include it. |
| "Number 002 looks free" | Take the highest number in `docs/features/` + 1. |
| "Briefing done, I'll write the spec" | Stop. The user refines the briefing first. |
