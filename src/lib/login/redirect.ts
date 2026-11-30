// Where to go after logging in (task 013). The "Log in" button passes the current page as ?redirect=…; it travels
// through the login mail. Only paths on our own site are accepted, otherwise a crafted link like
// /login?redirect=https://evil.example would send the user to another site right after a real login
// ("open redirect").

/** The redirect if it's a path on this site ("/en/events?q=x"), otherwise the fallback. */
export function safeRedirect(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  // must start with one "/": "//evil.example" and "/\evil.example" are read by browsers as another host
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  // no control characters (a tab or newline inside "/\t/evil.example" is dropped by browsers → "//evil.example")
  if (/[\u0000-\u001f\u007f]/.test(value)) return fallback;
  return value;
}
