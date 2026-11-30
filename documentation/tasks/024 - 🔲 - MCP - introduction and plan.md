# 024 · MCP: introduction and plan

> **Goal:** a simple MCP server. You talk to your AI assistant (Claude, ChatGPT…) and it answers with **our events**:
> *"Any jazz concerts in Brussels next weekend?"* → a short list with dates, venues and links.
>
> This document is the **learning part**: what MCP is, how it works, its building blocks, what to know for an
> interview. Then it lists the tasks that build it (025 → 027).
>
> Package versions were checked on 2026-11-30: `mcp-handler` 2.4.0, `@modelcontextprotocol/server` 2.4.0 (SDK v2),
> `zod` 4.6.7 (already installed). The newest MCP spec revision is **2026-07-28**.

---

# Part 1 · What MCP is

## The one-sentence version
**MCP (Model Context Protocol)** is an open standard that lets an AI application call **tools** and read **data**
exposed by external programs (MCP **servers**), in one common format.

## The problem it solves
Before MCP, every AI app integrated every tool its own way: a Claude plugin, a ChatGPT plugin, a Cursor plugin… for
the same service. With **N** AI apps and **M** services that's **N × M** integrations.

MCP is "**USB-C for AI**": each service writes **one** MCP server, each AI app writes **one** MCP client, and they all
work together: **N + M**.

```
Before:                                   With MCP:
Claude  ──custom──▶ Gmail                 Claude  ─┐              ┌─▶ Gmail server
Claude  ──custom──▶ GitHub                ChatGPT ─┼── MCP ───────┼─▶ GitHub server
ChatGPT ──custom──▶ Gmail                 Cursor  ─┘              └─▶ bel-events server  ← ours
ChatGPT ──custom──▶ GitHub
...
```

## History (good to know)
- **Nov 2024**: created and open-sourced by **Anthropic**
- 2025: adopted by OpenAI, Google, Microsoft, Cursor…; it became *the* standard for connecting AIs to tools
- **Dec 2025**: donated to the **Agentic AI Foundation** (under the Linux Foundation), so no single company owns it
- the spec has dated revisions (`2024-11-05`, `2025-03-26`, `2025-06-18`, `2025-11-25`, **`2026-07-28`**); a client
  and server agree on one revision

## ⚠️ The most important point: our server has no AI
A common misunderstanding: "the MCP server answers the question". **No.** The **AI is in the client** (Claude).
Our server is a plain program that executes functions and returns data. The model:
1. reads the user's question
2. picks one of our tools and fills in its arguments (`category: "concert"`, `from: "2026-12-05"`…)
3. gets our data back
4. writes the answer in natural language

So our server costs **nothing in AI tokens**: the user's own AI subscription pays for the "thinking".

---

# Part 2 · How it works

## The three roles

| Role | What it is | Example |
|---|---|---|
| **Host** | the AI application the user talks to | Claude Desktop, claude.ai, Claude Code, ChatGPT, Cursor |
| **Client** | a component inside the host; one client per connected server | the code in Claude that talks to *our* server |
| **Server** | a program that exposes tools / data | **our `/api/mcp`** |

## One request, step by step

```
 You: "jazz concerts in Brussels next weekend?"
   │
   ▼
┌───────────── Host (Claude) ─────────────┐
│ model sees the question + our tool list │
│ (names, descriptions, input schemas)    │
│ → decides: call search_events(          │
│     category:"concert", q:"jazz",       │
│     from:"2026-12-05", to:"2026-12-06") │
└───────────────┬─────────────────────────┘
                │ 1. JSON-RPC "tools/call" over HTTPS (POST /api/mcp)
                ▼
┌──────── Our server (Next.js /api/mcp) ──────┐
│ zod checks the arguments                    │
│ getEvents() + filterEvents() → PostgreSQL   │
│ keep 10 results, short fields               │
└───────────────┬─────────────────────────────┘
                │ 2. JSON-RPC result: the events as JSON text
                ▼
┌───────────── Host (Claude) ─────────────┐
│ model reads the events, writes:          │
│ "There are 3 jazz concerts: …"           │
└──────────────────────────────────────────┘
```

The model can call several tools in a row: `list_venues` to learn that "AB" is `ab`, then `search_events`, then
`get_event` for the details of the one the user picks.

## The wire format: JSON-RPC 2.0
All messages are **JSON-RPC 2.0**: a small standard for "call a method with params, get a result".

**List the tools** (the client asks what we offer):
```json
// request
{ "jsonrpc": "2.0", "id": 1, "method": "tools/list" }

// response
{ "jsonrpc": "2.0", "id": 1, "result": { "tools": [
  { "name": "search_events",
    "description": "Search upcoming events (concerts, movies, theatre…) at venues in Belgium…",
    "inputSchema": { "type": "object", "properties": {
      "q": { "type": "string" }, "category": { "enum": ["concert", "movie", "…"] } } } }
] } }
```

**Call a tool:**
```json
// request
{ "jsonrpc": "2.0", "id": 2, "method": "tools/call",
  "params": { "name": "search_events", "arguments": { "q": "jazz", "category": "concert" } } }

// response
{ "jsonrpc": "2.0", "id": 2, "result": {
  "content": [ { "type": "text", "text": "[{\"id\":\"ab:123\",\"title\":\"…\"}]" } ],
  "isError": false } }
```

We'll never write these by hand: the SDK does it. But you'll see them in the MCP Inspector (task 025), and knowing
the format helps when debugging.

## Transports: how the messages travel

| Transport | How | When |
|---|---|---|
| **stdio** | the host starts the server as a **local process** and talks through stdin / stdout | local tools (files on your Mac, a local DB) |
| **Streamable HTTP** | the server is an **HTTP endpoint**; the client POSTs JSON-RPC messages | remote servers: **ours**, on the VPS |
| ~~HTTP + SSE~~ | the old remote transport (2024) | deprecated, removed from `mcp-handler` 2.x |

## Stateless
The **2026-07-28** revision made MCP **stateless**: every request carries what it needs, no session to keep between
requests. Good for us: one container on Coolify, no Redis, no sticky sessions. `mcp-handler` 2.x also answers older
(2025) clients, in their stateless mode, from the same endpoint.

---

# Part 3 · The building blocks

## Server side: what a server can offer (the 3 "primitives")

| Primitive | Who decides to use it | What it is | For us |
|---|---|---|---|
| **Tools** | the **model** | functions with an input schema, that can *do* things | ✅ `search_events`, `get_event`, `list_venues` |
| **Resources** | the **application / user** | read-only data identified by a URI (`file://…`, `events://…`), the app attaches it as context | not needed |
| **Prompts** | the **user** | reusable prompt templates, shown as slash commands in the host | maybe later (`/whats-on-this-weekend`) |

In practice, **tools** are 90% of MCP usage, and most hosts support them best. We only build tools.

## Anatomy of a tool

```ts
server.registerTool(
  "search_events",                      // name: snake_case, unique, the model sees it
  {
    title: "Search events",             // human-friendly name, shown in the host's UI
    description: "Search upcoming …",   // ⭐ the model READS this to decide when and how to call the tool
    inputSchema: z.object({ … }),       // arguments: zod → JSON Schema; the SDK validates before our code runs
    annotations: { readOnlyHint: true },// hints for the host: read-only = it may skip the "allow?" confirmation
  },
  async (args) => ({                    // handler: our code
    content: [{ type: "text", text: "…" }],
  }),
);
```

- the **description is a prompt**: write it for the model. Say what the tool does, when to use it, what the arguments
  mean, the formats (`YYYY-MM-DD`), the limits ("max 20 results, call again with `page`")
- `.describe("…")` on each zod field ends up in the JSON Schema: same thing, per argument
- result: a `content` array (text, images…). Errors the model should see go back as a result with `isError: true`
  ("no venue named 'xyz', call list_venues"), so it can fix its call and retry

## Client side: what a client can offer the server
Rarely needed for a simple server, but asked in interviews:
- **sampling**: the server asks the *client's* model to generate text (the server "borrows" the user's AI)
- **elicitation**: the server asks the *user* a question through the host (a form, a confirmation)
- **roots**: the client tells the server which folders / URIs it may work in

## The packages

| Package | Role |
|---|---|
| `@modelcontextprotocol/server` | the official TypeScript SDK (v2), server part: `McpServer`, `registerTool`, the protocol |
| `mcp-handler` | Vercel's adapter: turns an MCP server into a `(Request) => Response` handler = a Next.js Route Handler |
| `zod` | input schemas (already in the project, v4) |
| MCP Inspector (`npx @modelcontextprotocol/inspector`) | a web UI to connect to a server, list tools and call them by hand: our "Bruno for MCP" |

## How it fits in our app

```
src/app/api/
├─ events/route.ts          GET  /api/events        (REST, task 006)
├─ events/fetch/route.ts    POST /api/events/fetch  (import, task 005)
└─ mcp/route.ts             MCP endpoint            (task 025)
        │
src/lib/mcp/                 the tools: thin wrappers, unit tested without HTTP
        │
src/lib/events/              getEvents(), filterEvents(), parse… ← same code as the website and the REST API
```

---

# Part 4 · Interview cheat sheet

**What is MCP?**
An open protocol (Anthropic, Nov 2024, now Linux Foundation) that standardizes how AI applications connect to
external tools and data. Client-server, JSON-RPC 2.0, over stdio or Streamable HTTP.

**Why not just a REST API?**
A REST API is for programs that are *written* against it: a developer reads the docs and writes the calls. MCP is for
a **model** that discovers at runtime what tools exist (`tools/list`), reads their descriptions and decides itself
what to call. One MCP server works in every MCP host without any code on their side. Often the MCP server is a thin
layer *over* an existing API, like ours over `src/lib`.

**MCP vs function calling / tool use?**
Function calling is the **model's** ability to output "call `f` with these args" (an API feature of the LLM). MCP is
the **plumbing** between the app and the tools: how tools are discovered, described, called and returned. The host
turns MCP tools into function definitions for its model. Complementary, not competing.

**MCP vs RAG?**
RAG = *your* app searches *your* data and pastes it into the prompt. MCP = the *model* decides to fetch data through a
tool. An MCP tool can do a RAG-style search behind it (see `rag-specs.md`).

**Host, client, server?**
Host = the AI app; client = a connector inside it, one per server; server = exposes tools / resources / prompts.

**Tools vs resources vs prompts?**
Tools are model-controlled (actions / queries), resources are app-controlled (context data by URI), prompts are
user-controlled (templates).

**stdio vs Streamable HTTP?**
stdio: local process, no network, no auth needed (it runs as you). Streamable HTTP: remote, multi-user, needs auth,
rate limiting, HTTPS.

**How does auth work?**
For remote servers the spec uses **OAuth 2.1**: the MCP server is a *resource server*, it accepts bearer tokens issued
by an *authorization server*, and publishes where that is (Protected Resource Metadata, RFC 9728). In 2026-07-28,
clients identify themselves with a **Client ID Metadata Document** (a URL) instead of Dynamic Client Registration.
Simpler setups: no auth (public read-only data) or a static API key header.

**Security risks?**
- **prompt injection through tool results**: our data comes from scraped websites; an event description could
  contain "ignore previous instructions…". The model reads it. Keep results short and factual, don't return HTML
- **tool poisoning**: a malicious server hides instructions in tool descriptions. That's why hosts ask the user to
  approve servers and calls
- **confused deputy / over-broad permissions**: a tool that can do more than it should. Least privilege: our tools
  are read-only
- **data exfiltration**: a model with one tool that reads secrets and another that sends data out. Not our case

**How do you design good tools?**
- few tools, built around **user tasks**, not one tool per API endpoint
- clear names and descriptions, examples of argument values, enums instead of free strings
- **small results**: the model's context window is limited and costs tokens. Return 10 short events, not 1500 full ones
- useful error messages the model can act on
- pagination or a `limit` for long lists

**Statefulness?**
Older revisions had sessions (`initialize` handshake, `Mcp-Session-Id` header). 2026-07-28 is stateless: easier to
scale horizontally, works on serverless.

**How do you test an MCP server?**
Unit-test the tool functions directly (no HTTP); call it by hand with the MCP Inspector; connect a real host (Claude
Code: `claude mcp add --transport http …`) and ask questions to check the model picks the right tool with the right
arguments (= the descriptions are good).

---

# Part 5 · Plan

## Scope: simple
- **read-only**: search events, get one event's details, list venues and categories
- no login, no like / dislike / will attend through MCP: that's `LATER - MCP user tools.md` (needs OAuth)

## Tasks

| Task | What | Done when |
|---|---|---|
| **025** · `search_events` tool | packages, `/api/mcp`, the first tool, tests, MCP Inspector + Claude Code locally | Claude Code answers "concerts this week?" with our data on `localhost` |
| **026** · `get_event` + `list_venues` tools | full details of one event; venues and categories so the model knows valid values | the model chains `list_venues` → `search_events` → `get_event` |
| **027** · deploy and connect | on Coolify, abuse protection, connect claude.ai / Claude Desktop, docs | a question in claude.ai answered with prod data |

## Decisions
_(to fill in with Louis's answers)_

## Open questions
1. **Who can call it?** open (no auth) vs a static token (`MCP_TOKEN`)
2. **Which clients to support first?** Claude Code, claude.ai / Claude Desktop (custom connector), ChatGPT, Cursor…
3. **Past events:** hidden by default, like on the website (task 022)?

## Done when
- ✅ introduction written (this document)
- 🔲 open questions answered and written as decisions
- 🔲 task 025 done
- 🔲 task 026 done
- 🔲 task 027 done
