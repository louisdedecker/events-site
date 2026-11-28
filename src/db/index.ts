import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/lib/env";
import * as schema from "./schema";

// A pool keeps a few connections open and reuses them: opening a new connection for every query is slow.
// globalThis trick: in `next dev`, hot reload re-runs this file on every change; without it, each reload would
// open a new pool and the old connections would stay open (PostgreSQL allows ~100 connections in total).
const globalForDb = globalThis as unknown as { pool?: Pool };

const pool = globalForDb.pool ?? new Pool({ connectionString: env.databaseUrl, max: 10 });
if (process.env.NODE_ENV !== "production") globalForDb.pool = pool;

// `db` is what the rest of the app imports: db.select()..., db.insert()..., db.execute(sql`...`)
export const db = drizzle(pool, { schema });
