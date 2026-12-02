# Domain docs

Single-context repo: one glossary and one folder of ADRs (architecture decision records).

## Where they are

```
/
├── GLOSSARY.md              ← the project's vocabulary
├── documentation/
│   ├── adr/                 ← 0001-some-decision.md, …  (wherever a skill says `docs/adr/`)
│   ├── specs/               ← what each part must do
│   └── tasks/               ← specs, tickets and their decisions
└── src/
```

`GLOSSARY.md` and `documentation/adr/` don't have to exist: `/domain-modeling` (through `/grill-with-docs`) creates them
when the first term or decision is settled. When they're missing, carry on without mentioning it.

## Before exploring, read

- `GLOSSARY.md`
- the spec in `documentation/specs/` of the part you work on
- the ADRs about that area

## Use the glossary's vocabulary

Name things (task titles, tests, proposals) with the terms in `GLOSSARY.md`, not synonyms it avoids. A missing concept
is either a word the project doesn't use (reconsider) or a real gap (note it for `/domain-modeling`).

## Decisions: task document or ADR

Decisions normally go in the task document. Offer an ADR only when the decision is hard to reverse, surprising without
context and a real trade-off.

## Flag ADR conflicts

If your output contradicts an ADR, say so explicitly:

> _Contradicts ADR-0007 (…), but worth reopening because…_
