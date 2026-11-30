// Better Auth in the browser (task 013): calls /api/auth/… with fetch, the session cookie comes along by itself.
// Used by the login, verify and profile pages (client components).
import { createAuthClient } from "better-auth/react";
import { magicLinkClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  // no baseURL: same site as the page, so relative /api/auth/… URLs
  plugins: [magicLinkClient()],
});
