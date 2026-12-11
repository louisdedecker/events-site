That `/setup-matt-pocock-skills` command isn't installed in this session, so it didn't run. Here's how his skills ([github.com/mattpocock/skills](https://github.com/mattpocock/skills)) map onto your SDD loop:

**Setup**
- **setup-matt-pocock-skills:** run once per repo. It asks you to choose an issue tracker (GitHub, GitLab, local files…), define triage labels and choose where docs are saved. This is roughly his version of the "constitution".

**Specify + grill**
- **grill-me:** interviews you about a plan or design until every branch is resolved. This is the Clarify step.
- **grill-with-docs:** interviews you while building the project's domain model, updating `GLOSSARY.md` and ADRs inline. A grill that also updates your docs.
- **to-spec:** turns the current conversation into a spec and publishes it to the issue tracker.
- **prototype** *(optional)*: builds a throwaway prototype to answer a design question.

**Plan + tasks**
- **to-tickets:** breaks a plan, spec or conversation into tracer-bullet tickets with blocking edges. Each ticket is a thin vertical slice through all layers.
- **wayfinder:** plans very large work as a shared map of decision tickets, resolved one at a time.

**Implement + test**
- **implement:** builds from a spec or tickets, using `/tdd` at agreed points and running `/code-review` before committing.
- **implement-spec:** implements a whole spec on one integration branch, running subagents across ready tickets. These are your parallel agents.
- **tdd:** runs a red-green-refactor loop, one vertical slice at a time.

**Review**
- **code-review:** reviews the diff against repo standards *and the originating spec*, using parallel subagents. This is the "verify against spec" step.
- **pr:** defines the PR body, including evidence and a merge-risk call. That links nicely to risk-based review.

**Improve the loop**
- **retro:** suggests improvements to the agent's environment after a session.
- **handoff:** compacts the conversation into a document for another agent to continue.

**His flow in one line:** `setup → grill-me / grill-with-docs → to-spec → to-tickets → implement (+tdd) → code-review`

**Interview angle:** his approach is lighter than Spec Kit. The spec lives in your **issue tracker** (GitHub Issues) rather than in spec files in the repo, and the "personas" are skills, not simulated roles like in BMAD. Rather than role-play agents, use separate skills and subagents for grilling, implementing and reviewing, so the reviewer never grades its own work.
