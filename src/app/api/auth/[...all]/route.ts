// Every /api/auth/* URL (task 013): /api/auth/sign-in/magic-link, /api/auth/magic-link/verify,
// /api/auth/get-session, /api/auth/sign-out… [...all] is a catch-all segment; Better Auth routes them itself.
import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/login/auth";

// getAuth() inside the functions, not at import: `next build` loads this file without secret or database
export const GET = (request: Request) => toNextJsHandler(getAuth()).GET(request);
export const POST = (request: Request) => toNextJsHandler(getAuth()).POST(request);
