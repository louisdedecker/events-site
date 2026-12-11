# Feature 001 · v1 · specs

The specs written before the feature folders, one file per part of the project, in [`specs/`](specs/).
Each file ends with a `# Status` section (✅ done, 🔲 to do, with the task number).

| Part | File | What it covers |
|---|---|---|
| REST API | [api-specs.md](specs/api-specs.md) | the backend: decisions D1–D6, endpoints, database |
| MCP server | [mcp-specs.md](specs/mcp-specs.md) | the MCP tools that let AI clients search the events (tasks 024–031) |
| Website | [website-specs.md](specs/website-specs.md) | the user-facing site at `/<language>/events`: features, login, marks |
| Mobile app | [mobile-app-specs.md](specs/mobile-app-specs.md) | the future iOS + Android app; nothing built yet |
| RAG | [rag-specs.md](specs/rag-specs.md) | answering questions with our own data; a first intro, nothing decided |

What becomes of these files now that each new feature has its own `specs.md` is still open 🔲
(see `docs/project-methodology.md`, "Open").
