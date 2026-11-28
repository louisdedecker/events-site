# 023 - tests: implement tests

> Builds on the test setup from task 002 (vitest) and task 005 (test database, fixtures).
> Feeds task 009: CI runs `npm test` (and, from part D, `npm run test:e2e`) before every deploy.

## High-level overview

The project already has **21 test files**, but they cover the "logic" layer only: pure functions
(`params.ts`, `date-range.ts`, `map-event.ts`…), the import and the two event API routes. Three layers have no
tests at all:

```
            ┌───────────────────────────────┐
   few      │  E2E (Playwright)              │  a real browser on the running app      ← none yet (part D)
            ├───────────────────────────────┤
            │  component (Testing Library)   │  render a React component, click, check ← none yet (part C)
            ├───────────────────────────────┤
   many     │  unit + integration (vitest)   │  functions, routes, SQL on the test DB  ← 21 files, gaps (part B)
            └───────────────────────────────┘
```

This is the "test pyramid": many fast, cheap tests at the bottom, a few slow, broad ones at the top.

| Part | What | Result |
|---|---|---|
| A | coverage report: measure what is tested | `npm run test:coverage`, a list of the gaps |
| B | fill the unit / integration gaps | tests for `/api/health`, `query.ts`, `get-venues.ts`, `last-import.ts` |
| C | component tests | `event-filters`, `pagination`, `event-modal`, `language-switcher` rendered and clicked |
| D | end-to-end smoke tests | Playwright: home → events → filter → detail overlay → language switch |
| E | wire it in | npm scripts, task 009's workflow, the testing rules written down |

### Terms

| Term | Meaning |
|---|---|
| **unit test** | tests one function alone, no database, no network. Milliseconds |
| **integration test** | tests several parts together, here code + a real PostgreSQL (the `bel_events_test` database) |
| **component test** | renders one React component in a fake browser (jsdom) and checks what the user would see |
| **E2E** (end-to-end) | a real browser drives the real running app, like a user |
| **coverage** | the % of lines / branches that ran during the tests. A tool to *find* untested code, not a goal in itself |
| **fixture** | fixed sample data the tests use (`test/fixtures/scraped/*.json`) |

---

## Part A: coverage report

Install vitest's coverage provider (same major version as `vitest`):

```bash
npm install -D @vitest/coverage-v8
```

```jsonc
// package.json → "scripts"
"test:coverage": "vitest run --coverage"
```

```ts
// vitest.config.ts → test: { … }
coverage: {
  include: ["src/**/*.{ts,tsx}"],
  exclude: ["src/**/*.test.ts", "src/types/**"],
  reporter: ["text", "html"], // text in the terminal, html in coverage/index.html
},
```

Add `coverage/` to `.gitignore`. Run it, open `coverage/index.html`, and note the files with low coverage at the
end of this document (section "Coverage before / after").

No minimum % is enforced: a threshold makes people write tests that run code without checking it. We use the report to
find untested **behaviour**.

---

## Part B: fill the unit / integration gaps

Files without a test file today:

| File | What to test | Kind |
|---|---|---|
| `src/app/api/health/route.ts` | 200 + `db.ok: true` with the test DB; 503 + `db.ok: false` when the query throws, no error details in the body | integration |
| `src/lib/events/query.ts` | the "current event" rule: an event not seen by its venue's latest import is hidden | integration |
| `src/lib/venues/get-venues.ts` | sorted by name; a venue whose events are all gone is not listed | integration |
| `src/lib/import/last-import.ts` | the date of the latest import, nothing when the DB is empty | integration |
| `src/lib/version.ts`, `src/proxy.ts` | too small / only config: **no test** (the E2E tests cover the proxy redirects) | n/a |

Same pattern as the existing route tests (`src/app/api/events/route.test.ts`): call the handler directly, no HTTP
server.

```ts
// src/app/api/health/route.test.ts
import { afterEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db";
import { GET } from "./route";

describe("GET /api/health", () => {
  afterEach(() => vi.restoreAllMocks());

  it("200 when the database answers", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, env: "test", db: { ok: true } });
  });

  it("503 without error details when the database is unreachable", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {}); // the route logs the error: keep the output clean
    vi.spyOn(db, "execute").mockRejectedValue(new Error("connect ECONNREFUSED 10.0.0.5:5432"));
    const res = await GET();
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.db).toEqual({ ok: false });
    expect(JSON.stringify(body)).not.toContain("10.0.0.5"); // the host name must not leak
  });
});
```

> `connection()` (from `next/server`) may complain outside a Next request. If it does, mock it at the top of the file:
> `vi.mock("next/server", async (orig) => ({ ...(await orig()), connection: async () => {} }))`.

Also: re-read the existing tests and add the **edge cases** the coverage report shows as not run (empty results,
invalid params, the last page of the pagination…).

---

## Part C: component tests

Today the component test files (`event-card.test.ts`…) only test helper functions exported next to the component.
Part C renders the components themselves.

### Setup

```bash
npm install -D @testing-library/react @testing-library/user-event @testing-library/jest-dom jsdom @vitejs/plugin-react
```

- **jsdom**: a fake browser DOM in Node (no real browser, so fast)
- **Testing Library**: finds elements **the way a user does** (by role, label, text), not by CSS class
- **user-event**: simulates real clicks and typing

Component test files end in `.test.tsx` (they contain JSX). They need jsdom; the other tests keep Node. In vitest 4+,
that's two **projects** in one config:

```ts
// vitest.config.ts (shape: keep the existing alias, globalSetup, fileParallelism, server.deps)
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    projects: [
      { extends: true, test: { name: "node", include: ["src/**/*.test.ts"], environment: "node" } },
      {
        extends: true,
        test: {
          name: "dom",
          include: ["src/**/*.test.tsx"],
          environment: "jsdom",
          setupFiles: ["./test/setup-env.ts", "./test/setup-dom.ts"],
        },
      },
    ],
  },
});
```

```ts
// test/setup-dom.ts
import "@testing-library/jest-dom/vitest"; // adds expect(...).toBeInTheDocument(), toHaveAttribute(), …
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
afterEach(() => cleanup()); // unmount what each test rendered
```

Components call `useTranslations()` (next-intl) and use the i18n `Link`: wrap them in a small helper that gives them
the real English messages, so the tests also catch a missing translation key.

```tsx
// test/render.tsx
import { render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import messages from "../translations/en.json";

export function renderWithIntl(ui: React.ReactElement) {
  return render(<NextIntlClientProvider locale="en" messages={messages}>{ui}</NextIntlClientProvider>);
}
```

The i18n `Link` and `useRouter` come from `next/navigation`, which needs a Next app around it: mock
`@/i18n/navigation` in the test file (`Link` → a plain `<a>`, `useRouter` → `{ push: vi.fn(), replace: vi.fn() }`).

### What to test

| Component | Behaviour to check |
|---|---|
| `pagination.tsx` | nothing when 1 page; "Previous" is not a link on page 1; links keep the filters and drop `page=1` |
| `event-filters.tsx` | typing / choosing a filter updates the URL (router called with the right query); "reset" clears them |
| `event-modal.tsx` | close button and Escape close it; body scroll is locked while open (task 018) |
| `language-switcher.tsx` | lists EN / FR / NL, the current one is marked, choosing one changes the language and keeps the path |
| `event-info-button.tsx` | opens / closes the info text |

Example:

```tsx
// src/components/pagination.test.tsx
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "../../test/render";
import { Pagination } from "./pagination";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, ...props }: { href: string }) => <a href={href} {...props} />,
}));

describe("<Pagination>", () => {
  it("renders nothing when everything fits on one page", () => {
    const { container } = renderWithIntl(<Pagination params={new URLSearchParams()} page={1} pageCount={1} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("page 2 of 3: both links keep the filters, page 1 is the plain URL", () => {
    renderWithIntl(<Pagination params={new URLSearchParams("q=jazz&page=2")} page={2} pageCount={3} />);
    expect(screen.getByRole("link", { name: /previous/i })).toHaveAttribute("href", "/events?q=jazz");
    expect(screen.getByRole("link", { name: /next/i })).toHaveAttribute("href", "/events?q=jazz&page=3");
  });
});
```

> Server components that are `async` (pages that `await` the database) can't be rendered by Testing Library. Those
> are covered by the integration tests (the data) and the E2E tests (the page).

---

## Part D: end-to-end smoke tests (Playwright)

A handful of tests that open the **real app** in a real browser (Chromium), with the test database and the fixtures.
They catch what nothing else does: routing, the proxy's language redirect, the `@modal` intercepted route (task 017),
JavaScript that crashes in the browser.

```bash
npm init playwright@latest   # choose: TypeScript, folder e2e/, no GitHub Actions workflow (task 009 has one)
```

```ts
// playwright.config.ts (shape)
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  use: { baseURL: "http://localhost:3100" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // a production build, on its own port, against the TEST database (never your dev data)
    command: "npm run build && npm run start -- -p 3100",
    url: "http://localhost:3100/api/health",
    env: { NODE_ENV: "test" }, // → .env.test
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
  globalSetup: "./e2e/global-setup.ts", // reset the test DB + import test/fixtures/scraped (reuse test/db.ts)
});
```

Smoke tests (one file per flow, a few assertions each):

| Flow | Check |
|---|---|
| language redirect | `/events` with `Accept-Language: fr` → `/fr/events` |
| list | `/en/events` shows the fixture events, hides past events (task 022) |
| filter | typing "jazz" leaves only "Jazz Night"; the URL has `q=jazz`; reload keeps it |
| detail overlay | clicking a card opens the overlay over the list, Escape closes it, the URL goes back |
| detail page | opening `/en/events/<id>` directly shows the full page, not a 404 (task 017) |
| language switch | switching to NL keeps the page and translates the labels |

```ts
// e2e/detail-overlay.spec.ts
import { expect, test } from "@playwright/test";

test("a card opens the detail overlay, Escape closes it", async ({ page }) => {
  await page.goto("/en/events");
  await page.getByRole("link", { name: "Jazz Night" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page).toHaveURL(/\/en\/events\/.+/);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page).toHaveURL(/\/en\/events$/);
});
```

Playwright's files go into `.gitignore`: `test-results/`, `playwright-report/`, `playwright/.cache/`.
vitest must ignore `e2e/` (its `include` only matches `src/**`, so it already does).

---

## Part E: wire it in

### npm scripts

| Script | Command |
|---|---|
| `test` | `vitest run` (unchanged: unit + integration + component) |
| `test:watch` | `vitest` (unchanged) |
| `test:coverage` | `vitest run --coverage` (part A) |
| `test:e2e` | `playwright test` (part D) |

### CI (task 009)

Add to the **check** job, after `npm test`:

```yaml
      - run: npx playwright install --with-deps chromium   # the browser + its Linux libraries
      - run: npm run test:e2e
        env:
          DATABASE_URL: postgres://bel_events:bel_events@localhost:5432/bel_events_test
```

and update task 009's YAML and its "Done when" list in the same task.

### Testing rules (to add to CLAUDE.md)

- every new function with logic gets a unit test next to it (`x.ts` → `x.test.ts`)
- every API endpoint change gets a route test (`route.test.ts`), like `documentation/api-endpoints.md` gets a line
- a fixed bug gets a test that fails without the fix
- a new user flow gets an E2E test only when it crosses pages / routing (keep the E2E suite small and fast)

---

## Coverage before / after

| | Lines | Branches |
|---|---|---|
| before (part A) | 🔲 | 🔲 |
| after (part E) | 🔲 | 🔲 |

---

## Done when

- [ ] 🔲 A: `npm run test:coverage` works, `coverage/` ignored, "before" numbers noted
- [ ] 🔲 B: tests for `/api/health`, `query.ts`, `get-venues.ts`, `last-import.ts`, plus the edge cases from the report
- [ ] 🔲 C: jsdom + Testing Library set up; `pagination`, `event-filters`, `event-modal`, `language-switcher`,
  `event-info-button` have `.test.tsx` files
- [ ] 🔲 D: Playwright set up against the test database; the 6 smoke flows pass
- [ ] 🔲 E: scripts in `package.json`; task 009's workflow runs `test:e2e`; testing rules in CLAUDE.md;
  "after" numbers noted
- [ ] 🔲 `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e` and `npm run build` all pass
