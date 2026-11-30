// Who is logged in? (task 013) For server components and route handlers.
import { headers } from "next/headers";
import { getAuth } from "@/lib/login/auth";

/** The session of the current request (user + session), or null for an anonymous visitor. */
export async function getSession() {
  // headers() = the request's headers, cookie included. It makes the component dynamic: wrap it in <Suspense>.
  return getAuth().api.getSession({ headers: await headers() });
}
