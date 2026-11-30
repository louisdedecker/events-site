import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/lib/env";
import * as schema from "./schema";

// A pool keeps a few connections open and reuses them: opening a new connection for every query is slow.
// globalThis trick: in `next dev`, hot reload re-runs this file on every change; without it, each reload would
// open a new pool and the old connections would stay open (PostgreSQL allows ~100 connections in total).
const globalForDb = globalThis as unknown as { pool?: Pool };

function createPool() {
  const p = new Pool({ connectionString: env.databaseUrl, max: 10 });
  // When an IDLE connection dies (database restarted, network cut), the pool emits "error". Without a listener,
  // Node.js treats it as an uncaught exception and the whole app crashes. With it: log, the pool drops that
  // connection and opens a new one on the next query.
  p.on("error", (err) => console.error("[db] idle connection error", err.message));
  return p;
}

let instance: NodePgDatabase<typeof schema> | undefined;

/**
 * The database, created on the FIRST CALL, not when this file loads (task 008). `next build` loads every route file
 * to inspect it; creating the pool at import read DATABASE_URL, so the build failed without it (as on Coolify).
 * Use: getDb().select()..., getDb().insert()..., getDb().execute(sql`...`)
 */
export function getDb() {
  if (!instance) {
    const pool = globalForDb.pool ?? createPool();
    if (process.env.NODE_ENV !== "production") globalForDb.pool = pool;
    instance = drizzle(pool, { schema });
  }
  return instance;
}
