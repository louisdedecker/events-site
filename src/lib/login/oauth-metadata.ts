// The answer of our /.well-known/… addresses (feature 005). Better Auth recognises them by their path and builds the
// documents from its config, but it only receives /api/auth/…: these routes pass the request on.
import { connection } from "next/server";
import { getAuth } from "@/lib/login/auth";

export async function GET(request: Request) {
  // Wait for a real request. `next build` also calls a GET route without dynamic parameters, to store its answer: it must
  // stop here, before getAuth() (no secret or database on the build machine)
  await connection();
  return getAuth().handler(request);
}
