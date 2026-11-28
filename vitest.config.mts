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
    setupFiles: ["./test/setup-env.ts"], // every worker: load .env.test
    // Integration tests share ONE test database and empty it: run test files one after the other, not in parallel.
    fileParallelism: false,
  },
});
