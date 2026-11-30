// Applies the drizzle/*.sql migrations this database doesn't have yet, then exits (task 008).
// Runs in the Docker container before the server starts: `node scripts/migrate.mjs && node server.js`.
// Same code as test/global-setup.ts step 2: drizzle-orm's migrate(), not drizzle-kit (a dev tool, not in the image).
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

if (!process.env.DATABASE_URL) {
  console.error("[migrate] Missing environment variable DATABASE_URL");
  process.exit(1);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
await client.end();
console.log("[migrate] database up to date");
