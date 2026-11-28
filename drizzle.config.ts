// Configuration of drizzle-kit, the command-line tool (npm run db:generate / db:migrate / db:studio).
// It is NOT used by the running app: the app connects through src/db/index.ts.
import { loadEnvConfig } from "@next/env";
import { defineConfig } from "drizzle-kit";

// drizzle-kit runs outside Next.js, so it doesn't read .env.local by itself.
// loadEnvConfig loads the .env* files exactly like `next dev` does (same files, same priority).
loadEnvConfig(process.cwd());

if (!process.env.DATABASE_URL) throw new Error("Missing environment variable DATABASE_URL (see .env.example)");

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle", // generated migration .sql files: committed to git, applied in order
  dbCredentials: { url: process.env.DATABASE_URL },
});
