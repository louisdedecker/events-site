# Authentication

Login by **magic link**: the user types an e-mail, gets a link, clicks it and is logged in. No password and no sign-up
page: the first login creates the user.

## Flow

### Log in
1. **Ask for the link**: "Log in" opens `/[locale]/login?redirect=<current page>`. The form sends the e-mail to
   `POST /api/auth/sign-in/magic-link`.
2. **Send the mail**: Better Auth creates a one-time token, valid **15 minutes**, and stores only its hash in
   `auth_verifications`. The mail goes out in the user's language, with a link to
   `/[locale]/login/verify?token=…&redirect=…`.
3. **Confirm**: the link opens a page with a "Log in" button. Opening the page doesn't log in, so a mail scanner that
   follows the link can't use the token up.
4. **Create the session**: the click runs a Server Action (`verifyLogin`). It checks and deletes the token, finds or
   creates the user in `users`, adds a row to `auth_sessions` and sets the session cookie.
5. **Go back** to the page the user came from (by default `/[locale]/events`).

An unknown, expired or already used token shows an error and a link to ask for a new mail.

### While logged in
- each request: the cookie's token is looked up in `auth_sessions` (`getSession()`, once per page render)
- the session lasts **30 days**, and restarts when the site is used (extended at most once a day)
- the top bar shows "Profile" instead of "Log in"; `/[locale]/profile` sends logged-out visitors to the login page

### Log out
"Log out" on the profile page calls `POST /api/auth/sign-out`: the `auth_sessions` row and the cookie are deleted, then
back to the list of events.

### Protections
- `redirect` only accepts paths on our own site (`safeRedirect`), so a crafted link can't send the user elsewhere
- at most 5 login requests per minute per IP (production only)
- Better Auth refuses a POST coming from another site (origin check)

## Libraries

| Library | Used for |
|---|---|
| `better-auth` | tokens, sessions, cookie, `/api/auth/*` routes; plugins `magicLink` and `nextCookies` (sets the cookie from a Server Action) |
| `drizzle-orm` | Better Auth reads and writes our PostgreSQL tables through its `drizzleAdapter` |
| `nodemailer` | sends the login mail over SMTP: **Mailpit** in dev, **Resend** in production |
| `next-intl` | translates the pages and the mail |

## Code

| File | Role |
|---|---|
| `src/lib/login/auth.ts` | Better Auth configuration (server) |
| `src/lib/login/auth-client.ts` | Better Auth in the browser (ask for the link, log out) |
| `src/lib/login/session.ts` | "who is logged in?" for server code |
| `src/lib/login/mail.ts`, `src/lib/mail.ts` | the login mail, and sending it over SMTP |
| `src/lib/login/redirect.ts` | `safeRedirect` |
| `src/app/api/auth/[...all]/route.ts` | every `/api/auth/*` URL |
| `src/app/[locale]/login/` | login page and `verify/` page |
| `src/db/schema.ts` | `users`, `auth_sessions`, `auth_accounts`, `auth_verifications` |

Environment variables: `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `SMTP_*`, `MAIL_FROM` (see `.env.example`).

Decisions and their reasons, and how to log in locally:
[task 013](features/001-v1/tasks/013%20-%20✅%20-%20website%20-%20authentication.md).

# Status
- magic link login, sessions, log out · done ✅ · task 013
- 6-digit code in the mail (needed before the mobile app) · not built 🔲
- Google login · not built 🔲
