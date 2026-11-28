// Runs in every test worker, BEFORE the test file is imported (vitest `setupFiles`):
// loads .env.test the same way Next.js would, so `@/db` connects to the test database.
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());
