import { connection } from "next/server";

// GET /api/health: tells n8n / Coolify / you that the app is up.
export async function GET() {
  // Next 16 with Cache Components: a GET handler that reads no request data is prerendered at build time.
  // `connection()` says "wait for a real request", so `time` is the current time, not the build time.
  // (This replaces the old `export const dynamic = "force-dynamic"`, which Cache Components removed.)
  await connection();
  return Response.json({ ok: true, time: new Date().toISOString() });
}
