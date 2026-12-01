// Runs in every test worker (vitest `setupFiles`). The cache functions of `next/cache` (task 033) only work inside
// Next.js: cacheTag() / cacheLife() throw outside a "use cache" scope, and the "use cache" directive itself is just
// a string for vitest. Here they do nothing, so the tests read the database every time; revalidateTag is a vi.fn(),
// so a test can check that the import calls it.
import { vi } from "vitest";

vi.mock("next/cache", () => ({
  cacheTag: vi.fn(),
  cacheLife: vi.fn(),
  revalidateTag: vi.fn(),
}));
