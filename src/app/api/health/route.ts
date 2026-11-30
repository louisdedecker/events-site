import { connection } from "next/server";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { env } from "@/lib/env";

// GET /api/health: tells n8n / Coolify / you that the app is up AND can reach the database.
export async function GET() {
  // Next 16 with Cache Components: a GET handler that reads no request data is prerendered at build time.
  // `connection()` says "wait for a real request", so `time` is the current time, not the build time.
  // (This replaces the old `export const dynamic = "force-dynamic"`, which Cache Components removed.)
  await connection();
  const time = new Date().toISOString();
  const appEnv = env.appEnv;

  try {
    // The smallest possible query: proves the connection, the user and the password work.
    // Drizzle's node-postgres driver returns timestamps as text ("2026-11-28 08:50:19.54+00"), not as Date.
    const { rows } = await getDb().execute<{ now: string }>(sql`select now() as now`);
    return Response.json({ ok: true, env: appEnv, time, db: { ok: true, time: rows[0].now } });
  } catch (error) {
    // 503 = "service unavailable": the app runs but can't do its job. Coolify's health check sees it.
    // Log the details on the server, but don't send them to the caller (they can contain host names).
    console.error("health: database unreachable", error);
    return Response.json({ ok: false, env: appEnv, time, db: { ok: false } }, { status: 503 });
  }
}
