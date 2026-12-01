# 027 · MCP: deploy and connect a client

> Part of the MCP plan, task 024. Needs tasks 025 and 026.

## High-level overview
1. deploy: nothing special, `/api/mcp` is a route of the same Next.js app, so pushing `main` deploys it on Coolify
   (task 008). Check that Traefik doesn't buffer or cut the response (MCP answers are short JSON, it should be fine)
2. protection: the server is **open, no login** (decision in task 024), so rate limiting only
3. connect a real AI host to `https://bel-events.supertoaster.be/api/mcp` and ask questions
4. docs, both (decision in task 024):
   - for developers: how to connect and test, in `documentation/mcp-documentation.md`
   - for users: a **"Connect your AI" page on the website**, in EN / FR / NL

## Connecting clients

| Host | How |
|---|---|
| **Claude Code** | `claude mcp add --transport http bel-events https://bel-events.supertoaster.be/api/mcp` |
| **claude.ai / Claude Desktop** | Settings → Connectors → Add custom connector → the URL |
| **ChatGPT** (nice to have, task 024) | paid plan; Settings → Apps / Connectors → create a custom connector → the URL, auth "No authentication". OpenAI changes this often: check their docs on the day |
| **clients that only speak stdio** | through the `mcp-remote` bridge: `npx -y mcp-remote https://…/api/mcp` |

No auth is needed to connect: claude.ai's custom connectors accept a server with no auth (or OAuth, which comes in
MCP v2: `LATER - MCP v2 - authenticated.md`).

## Protection
- no auth (task 024): the in-app rate limiter and the Traefik limit from `LATER - abuse protection.md` should cover
  `/api/mcp` too; results are capped by `limit` (max 50)

## The "Connect your AI" page
A public page on the website, written for users who are not developers:

- route `src/app/[locale]/connect-ai/page.tsx` (`/en/connect-ai`, `/fr/connect-ai`, `/nl/connect-ai`), linked from the
  footer (`src/components/site-footer.tsx`)
- texts in `translations/en.json`, `fr.json`, `nl.json` under a `connectAi` key, like the other pages (task 019)
- content:
  1. one sentence: "ask your AI assistant about events in Belgium, it answers with bel-events data"
  2. the URL `https://bel-events.supertoaster.be/api/mcp` with a **Copy** button
  3. how to add it, 3 short steps each: **claude.ai / Claude Desktop**, **ChatGPT** (paid plan), **Claude Code** (one
     command)
  4. 2–3 example questions: "Any jazz concerts in Brussels next weekend?", …
  5. a note: free, no account needed, upcoming events only
- built **after** claude.ai answered well with prod data (the steps on the page are the ones we really followed)

```tsx
// src/app/[locale]/connect-ai/page.tsx (sketch)
import { getTranslations } from "next-intl/server";
import { CopyButton } from "@/components/copy-button"; // a small client component: navigator.clipboard.writeText

const MCP_URL = "https://bel-events.supertoaster.be/api/mcp";

export default async function ConnectAiPage() {
  const t = await getTranslations("connectAi");
  return (
    <main className="mx-auto max-w-2xl p-6 space-y-6">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p>{t("intro")}</p>
      <div className="flex gap-2"><code>{MCP_URL}</code><CopyButton text={MCP_URL} /></div>
      {/* sections: claude.ai, ChatGPT, Claude Code, example questions */}
    </main>
  );
}
```

## How we built it (2026-11-30)

**Rate limit** (`src/lib/rate-limit.ts`): there was no rate limiter yet (`LATER - abuse protection.md` is not done),
so this task adds layer 3 of that document, for `/api/mcp` only: **60 requests / minute per IP**, fixed window, in a
`Map` in memory (enough for one container). The route wraps `mcp-handler`'s handler:

```ts
const limiter = createRateLimiter({ max: 60, windowMs: 60_000 });

async function limited(request: Request): Promise<Response> {
  const verdict = limiter.take(clientIp(request.headers));
  if (!verdict.ok) return Response.json({ error: "Too many requests, try again later." },
    { status: 429, headers: { "Retry-After": String(verdict.retryAfter) } });
  return handler(request);
}
export { limited as GET, limited as POST };
```

`clientIp()` reads `X-Real-IP` (set by Traefik), else the **last** `X-Forwarded-For` entry: the first ones are sent by
the client and can be faked, the last one is added by our proxy. Tested in `rate-limit.test.ts` and in the route
test (the 61st request gets `429`). The Traefik limit (layer 2) stays in the LATER task.

**"Connect your AI" page** (`src/app/[locale]/connect-ai/page.tsx`): built before the claude.ai test, with the steps
from the hosts' current menus; to re-check once claude.ai is connected for real. Static (prerendered per language).
- texts under `connectAi` in the 3 translation files; each host has `step1`–`step3`, with `<code>…</code>` tags
  rendered by `t.rich()` and the URL as a `{url}` value (only one place to change it)
- `src/components/copy-button.tsx`: a Client Component (the clipboard is a browser API), "Copy" → "Copied" for 2 s
- footer: a "Connect your AI" link above the credits

**Docs:** everything for developers in `documentation/mcp-documentation.md`: code map, how to connect each host,
test and debug, and the endpoint's reference (`api-endpoints.md` points to it).

## Still to do (needs the deploy, and you)
1. push `main` → Coolify deploys (task 008)
2. Inspector against prod:
   `npx @modelcontextprotocol/inspector --cli https://bel-events.supertoaster.be/api/mcp --transport http --method tools/list`
3. claude.ai → Settings → Connectors → Add custom connector → the prod URL; ask *"Any jazz concerts in Brussels next
   weekend?"*; compare the steps with the page and fix the texts if the menus differ
4. ChatGPT once (nice to have), write the result here

## Done when
- 🔲 `/api/mcp` answers in prod (MCP Inspector against the prod URL)
- ✅ protection in place, as decided in task 024 (60 requests / minute per IP)
- 🔲 claude.ai answers a question with prod data
- 🔲 ChatGPT tried once (nice to have): result written down here, works or not
- ✅ how to connect documented in `documentation/mcp-documentation.md`; `api-endpoints.md` points to it
- 🔲 "Connect your AI" page live in EN / FR / NL, linked from the footer (built ✅, live in prod 🔲); `website-specs.md` status updated ✅
