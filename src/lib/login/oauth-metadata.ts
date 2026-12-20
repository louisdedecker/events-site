// The answer of our /.well-known/… addresses (feature 005). Better Auth recognises them by their path and builds the
// documents from its config, but it only receives /api/auth/…: these routes pass the request on.
import { getAuth } from "@/lib/login/auth";

// getAuth() inside the function, not at import: `next build` loads the routes without secret or database
export const GET = (request: Request) => getAuth().handler(request);
