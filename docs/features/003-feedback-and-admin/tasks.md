# Feature 003: feedback and admin · tasks

Input: [specs.md](specs.md). Part: website.

Tech: no new library.
- the table: Drizzle (`src/db/schema.ts` + a generated migration), two `pgEnum`s for the type and the status
- the form and the admin actions: **Server Actions** with **Zod** checks (as `src/app/[locale]/events/actions.ts`),
  `useActionState` in the client form for the field errors and the "Sending…" state
- the spam and login limits: `createRateLimiter` + `clientIp` (`src/lib/rate-limit.ts`), the IP read with
  `headers()` from `next/headers`
- the admin cookie: no session table. The cookie holds `<expiry>.<signature>`, the signature an HMAC-SHA256
  (`node:crypto`) of the expiry with a key derived from `ADMIN_PASSWORD` + `BETTER_AUTH_SECRET`: it can't be forged,
  it expires, and changing the password invalidates it (M14). Password compared with `timingSafeEqual` (as
  `src/lib/auth.ts`)
- the logic in plain modules (`src/lib/feedback/`, `src/lib/admin/`) so Vitest can test it; the pages stay thin

Tests: unit tests on the validation and the cookie signing; database tests on storing, listing, filtering, status and
delete (test database, `npm run db:up`). The screens are checked at each STOP, in the running app.

## Task 1: the messages table and its logic
- Spec: M5, M8, §Data, §Limits and edge cases
- ✅ schema: `feedback_type` enum (`venue`, `bug`, `other`), `feedback_status` enum (`new`, `read`, `done`), table
  `feedback_messages` with the columns of §Data (user id → `users.id`, `on delete set null`), an index on
  `created_at`; migration generated with `npm run db:generate -- --name feedback_messages`, SQL read, applied to dev
- ✅ `src/lib/feedback/validate.ts`: one Zod schema for the form (type, venue name / city / website, message, e-mail,
  the field rules and lengths of M4–M6 and §Limits; website without `http(s)://` gets `https://`); returns the clean
  values or the field errors as translation keys
- ✅ `src/lib/feedback/messages.ts`: `createFeedbackMessage`, `listFeedbackMessages({ type?, status? })` (newest
  first), `countNewFeedbackMessages`, `setFeedbackStatus(id, status)`, `deleteFeedbackMessage(id)`
- ✅ tests: the validation (required fields per type, lengths, website and e-mail, `https://` added); the database
  functions (store, list order, filters, count, status change updates `updated_at`, delete, user deleted → message
  kept with no user)
- ✅ docs: `docs/database/schema.md` (the table), `docs/project-documentation.md` (tables list)
- **STOP**:
  - ✅ (checked: ran all four, 279 tests pass) `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass
  - ✅ (checked: psql `\d feedback_messages`) `npm run db:migrate` on the dev database creates `feedback_messages` (visible in `npm run db:studio` or psql)
- ⏱️ Agent time: 3 min

## Task 2: the feedback page and the footer link
- Spec: M1–M10, M21, M22, §Screens/Footer, §Screens/Feedback page
- ✅ footer: the link "Suggest a venue · Report a bug" after "Connect your AI" (`site-footer.tsx`)
- ✅ page `src/app/[locale]/feedback/page.tsx` (title, intro, the form) and its metadata title
- ✅ client form (shadcn `Select`, `Input`, a textarea styled like `Input` (add shadcn's `textarea`), `Button`): the
  type shows / hides the venue fields; logged in → e-mail prefilled from the session; a hidden honeypot field
  (off-screen, `tabIndex={-1}`, `autoComplete="off"`, `aria-hidden`); field errors under each field; "Sending…";
  the thank-you state with "Send another message"
- ✅ Server Action `sendFeedback`: rate limit 5 / 10 min per IP (M10), honeypot filled → pretend success, store
  nothing (M9); validate (Task 1); store with language, user id (session), user agent (M8); results: `ok`,
  `fieldErrors`, `tooMany`, `error`
- ✅ tests: the action's logic that can be tested without Next (honeypot, rate limit, mapping to the result) put in
  `src/lib/feedback/` and unit tested
- ✅ translations EN / FR / NL: footer link, page title and intro, labels, type names, hints, buttons, every message
  of §Screens/Feedback page (M22)
- ✅ analytics: `feedback-link` on the footer link; `feedback-type` (data `type`) on a type change; `feedback-submit`
  (data `type`) on Send; `feedback-sent` (data `type`) when stored; `feedback-again` on "Send another message"; never
  the e-mail, venue or message (M21)
- ✅ docs: `docs/features/001-v1/specs/website-specs.md` status line "venue suggestion" → feature 003;
  task 034's list of analytics events gets the five new events
- **STOP**:
  - ✅ (checked: ran all four, 287 tests pass) `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass
  - ✅ (checked: curl on /en/events, /en/connect-ai, /fr/login, /nl/profile and /en|fr|nl/feedback) the footer shows "Suggest a venue · Report a bug" on every page; it opens `/en/feedback` (and `/fr/…`,
    `/nl/…` translated)
  - ✅ (checked: Playwright in Chrome + psql) send a venue suggestion with only the venue's name: the thank-you message shows and a row is in
    `feedback_messages` with type `venue`, status `new`
  - ✅ (checked: Playwright in Chrome) "Report a bug" without a message: "Enter a message." under the field, the other fields stay filled
  - ✅ (checked: Playwright in Chrome, five sent then the sixth) a sixth message within 10 minutes: "Too many messages, try again in a few minutes."
  - 🔲 the form looks right on a phone (375 px) and in dark mode
- ⏱️ Agent time: 6 min

## Task 3: admin login
- Spec: M11–M14, M19, M20, §Screens/Admin: password page
- ✅ `ADMIN_PASSWORD` in `src/lib/env.ts` (optional getter: `undefined` when not set) and `.env.example` (with how to
  generate one, and "Coolify only in prod")
- ✅ `src/lib/admin/session.ts`: `checkPassword(sent)` (constant time), `createAdminToken(now)` /
  `verifyAdminToken(token, now)` (HMAC, 7 days, see "Tech"), the cookie's name and options (httpOnly, sameSite lax,
  secure when `APP_ENV` is production, path `/`, maxAge 7 days), `isAdmin()` reading the cookie with `cookies()`
- ✅ tests: right / wrong password, no password set; token valid, expired, tampered, signed with another password
- ✅ `src/app/[locale]/admin/page.tsx`: `ADMIN_PASSWORD` not set → `notFound()`; no valid cookie → the password form;
  valid → a placeholder "Messages" title (Task 4 fills it); metadata `robots: noindex, nofollow`; English texts
- ✅ Server Actions `adminLogin` (rate limit 5 / min per IP, then set the cookie) and `adminLogout` (delete the
  cookie); "Log out" button on the placeholder
- ✅ analytics: none on admin pages (spec principle); the Umami tracker may still count the page view
  (`/en/admin`, no data)
- ✅ docs: `docs/project-documentation.md` (the admin part, its variable, its cookie), Coolify: add `ADMIN_PASSWORD` in
  the app's environment variables (written as a step for the owner in the doc)
- **STOP**:
  - ✅ (checked: ran all four, 301 tests pass) `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass
  - ✅ (checked: curl, dev on :3100 without the variable: /en/admin, /fr/admin, /admin → 404) without `ADMIN_PASSWORD` in `.env.local`: `/en/admin` is a 404
  - ✅ (checked: Playwright in Chrome, cookie httpOnly / lax / 7 days) with it: `/en/admin` shows the password form; a wrong password → "Wrong password."; the right one → the
    "Messages" page; reload → still in; "Log out" → the password form again
  - ✅ (checked: Playwright in Chrome, five wrong then the sixth) a sixth wrong try within a minute → "Too many tries, wait a minute."
- ⏱️ Agent time: 7 min

## Task 4: admin messages page
- Spec: M15–M18, §Screens/Admin: messages
- ✅ the page (valid cookie): "Messages · N new", "Log out", the two filters (shadcn `Select`, in the URL:
  `?type=bug&status=new`), one block per message with every field of M15, newest first; "No messages."
- ✅ Server Actions `setStatus(id, status)` and `deleteMessage(id)`: each checks the admin cookie first (not valid →
  nothing changes, the page shows the password form), then refreshes the page (`revalidatePath` / `refresh`)
- ✅ per message: the buttons for the two other statuses; "Delete" with shadcn's `AlertDialog` ("Delete this
  message?" [Cancel] [Delete]); e-mail as `mailto:`; website in a new tab (`rel="noopener noreferrer"`)
- ✅ tests: the actions refuse without a valid cookie (the check lives in `src/lib/admin/`, unit tested); the filters'
  URL values are checked (unknown values → all)
- ✅ analytics: none (spec principle)
- ✅ docs: `docs/project-documentation.md` (the admin page), spec status of `website-specs.md`
- **STOP**:
  - ✅ (checked: ran all four, 313 tests pass) `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass
  - ✅ (checked: Playwright in Chrome, three test messages put in the dev database: the Task 2 ones were gone) the messages sent in Task 2 are listed, newest first, with every field; the title counts the new ones
  - ✅ (checked: Playwright in Chrome + the URL) the filters narrow the list; "Mark read" / "Mark done" change the status; "Delete" asks, then removes it
  - 🔲 the page looks right on a computer and a phone, light and dark
- ⏱️ Agent time: 4 min

## After the line
No Shoulds.
