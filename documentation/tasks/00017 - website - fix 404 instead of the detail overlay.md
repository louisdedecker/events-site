# 00017 - website - fix 404 instead of the detail overlay

## Why
Tapping **info** on a card (e.g. `http://10.0.0.31:3000/events/botanique%3A50508?language=en`) showed a
**404 "could not be found"** instead of the overlay of task 00014.

## Diagnosis (how we found it)
1. A **direct load** of the URL worked: the server rendered the event as a full page (`[id]/page.tsx`).
   So the event exists, and the database and `getEvent()` were fine.
2. Reproduced the **click** in a headless Chromium (Playwright script, not part of the project): the URL changes, but
   no `<dialog>` opens and the page shows the 404 text. So only the **client-side navigation** fails, and that's
   the one Next.js intercepts for the overlay.
3. `curl` with the headers a client navigation sends (`RSC: 1`, `Next-Url: /events`) answered with
   `x-nextjs-rewritten-path: /events/(.)(.)botanique%3A50508`. There are **two** `(.)` where there should be one.
4. `.next/dev/server/interception-route-rewrite-manifest.js` lists the same rewrite **twice**. The production
   build (`.next/server/…`) lists it once.
5. In `node_modules/next/dist/server/lib/router-utils/setup-dev-bundler.js` (Next 16.4.6, still the same in
   16.5.0-rc.0), each time the dev server re-scans `src/app` after a file change, it does:
   ```js
   opts.fsChecker.rewrites.beforeFiles.push(...interceptionRoutes); // appends, never clears the old ones
   ```

### What the bug does
How an intercepted route works: on a client navigation from `/events`, Next.js **rewrites** the URL to the
`(.)` folder:

```
/events/botanique%3A50508  ──rewrite──▶  /events/(.)botanique%3A50508      → @modal/(.)[id]/page.tsx, id = "botanique:50508" ✅
```
With the rewrite listed twice, the second copy matches the result of the first one (its regex `^/events/([^/]+)$`
also matches `(.)botanique%3A50508`):
```
/events/botanique%3A50508 ─▶ /events/(.)botanique%3A50508 ─▶ /events/(.)(.)botanique%3A50508
                                                              → @modal/(.)[id]/page.tsx, id = "(.)botanique:50508"
                                                              → getEvent() finds nothing → notFound() → 404 ❌
```
This only happens in `npm run dev`, after a file in `src/app` changed (so: during every task). A restart of
`npm run dev` fixes it until the next change. Production isn't affected.

## Fix
We can't fix Next.js itself (a patch in `node_modules` is lost on every `npm install`). The broken rewrite still
reaches **our** page, only with `(.)` in front of the id. No event id starts with `(.)` (ids look like
`venue:number`), so `decodeId()` in `src/lib/events/detail-params.ts` drops them:

```ts
export function decodeId(id: string): string {
  let decoded = id;
  try {
    decoded = decodeURIComponent(id);
  } catch {
    // malformed escape: keep it as it is
  }
  return decoded.replace(/^(?:\(\.\))+/, ""); // "(.)(.)ab:1" → "ab:1"
}
```
`decodeId()` is used by both the overlay and the full page, so both are covered.

Test (`src/lib/events/detail-params.test.ts`), written first. It failed before the fix:
```ts
expect(decodeId("(.)ab%3A123")).toBe("ab:123");
expect(decodeId("(.)(.)ab:123")).toBe("ab:123");
expect(decodeId("%28.%29ab%3A123")).toBe("ab:123"); // "(" and ")" percent-encoded
```

## Verified
- Playwright click on **info** at `http://10.0.0.31:3000/events?language=en` → `<dialog>` open, details shown, no 404.
- `vitest`: 81/81 tests pass; `tsc --noEmit` passes.

## Later
When a Next.js release appends the rewrites without duplicates (check `setup-dev-bundler.js`), this workaround can
go. It does no harm if it stays.
