# RAG specs

What the RAG part must do. Nothing is decided or built yet; this file is a first intro.

## What it is
**RAG** (Retrieval-Augmented Generation) is a way to let an AI (LLM) answer questions with **our own data** instead
of only what it learned during training. It works in two steps:

1. **Retrieval**: find the events that best match the question, by meaning, not only by exact words
2. **Generation**: give those events to the LLM together with the question, and let it write the answer

```
"something chill with live jazz in Ghent next week?"
        │
        ▼
 1. retrieval ── search PostgreSQL ──► 10 best-matching events
        │
        ▼
 2. generation ── LLM gets question + those 10 events ──► answer with links to the events
```

The "search by meaning" is done with **embeddings**: a model turns a text into a list of numbers (a vector), and texts
with a similar meaning get vectors that are close to each other. "Jazz evening" and "live saxophone quartet" end up
close, even with no word in common. This is what the current free-text search (`q`, task 00011) can't do.

## Features (ideas)
- ask a question in natural language, in EN / FR / NL, and get an answer with links to the matching events
- "events like this one" (similar events) on the detail overlay
- the same search used by the website, the MCP server (`mcp-specs.md`) and later the mobile app

## Tech (first direction, not decided)
- vectors stored in the **same PostgreSQL** with the **pgvector** extension: no extra database (D5 stays true)
- one embedding per event (and language), computed from title, category, venue and description
- embeddings are (re)computed during the import `POST /api/events/fetch`, only for new or changed events
- the retrieval combines the vector search with the normal filters (date, city, venue, category)
- the logic lives in plain functions in `src/lib`, shared by the website, the API and the MCP server

## Open questions
- which embedding model and which LLM (cost, speed, multilingual quality)
- does the website need the "generation" step, or is a better search (retrieval only) enough? With the MCP server,
  the user's own AI client can do the generation step itself
- abuse protection and cost limits, since every question costs an LLM call (D6)
