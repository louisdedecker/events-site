import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // same "@/…" alias as tsconfig.json, so tests can import "@/lib/env"
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.ts"],
    globalSetup: ["./test/global-setup.ts"], // once: create + migrate the test database
    // every worker: load .env.test; no-op next/cache (the data cache of task 033 only runs inside Next.js)
    setupFiles: ["./test/setup-env.ts", "./test/setup-next-cache.ts"],
    // Integration tests share ONE test database and empty it: run test files one after the other, not in parallel.
    fileParallelism: false,
    // next-intl imports "next/navigation" without ".js", which Node's own ESM loader can't resolve (task 019).
    // "inline" lets Vite load next-intl instead, and Vite's resolver finds the file.
    server: { deps: { inline: ["next-intl"] } },
  },
});
