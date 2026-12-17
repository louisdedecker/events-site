# Feature 003: feedback and admin · specs

Input: [briefing.md](briefing.md). Part: website.

The decisions behind this spec were taken by Claude Code at the user's request ("take decisions, ask me questions
afterwards"); they are the 🔲 items of the briefing and are reviewed with the user after the build.

## Goal
- Any visitor can send a message to the site's owner: suggest a venue that isn't on the site, report a bug, or
  anything else.
- The owner reads the messages in an admin part of the site, protected by a password, and keeps track of what they
  handled.

## Principles
- **Stored in our PostgreSQL**: the messages live in a table of the app's database (Drizzle schema + migration), like
  the rest of the data. Nothing is sent to an outside service.
- **One password, no account**: the admin part is opened with one password from the environment (`ADMIN_PASSWORD`,
  `.env.local` in dev, the Coolify UI in prod, never committed). It's independent from the visitors' login (magic
  link): the owner doesn't need a visitor account.
- **Secure by default**: no password set → the admin part doesn't exist (404). The password is never stored in a
  cookie or a log; the cookie holds a signed, expiring proof.
- **No new library**: what the stack has (Next.js Server Actions, Zod, Drizzle, the in-memory rate limiter, shadcn/ui).
- Controls are **shadcn/ui** components, icons are **lucide**, the brand colour is `primary` (#0E7C78), never
  hard-coded.
- **Analytics** on the public form: everything clickable records an event (`data-track` or `track()`, kebab-case).
  Never an e-mail, a user id, a message text or a token.
- **Three languages** for the public form (EN / FR / NL, `translations/*.json`). The admin pages are English only:
  only the owner uses them.
- The admin pages record no analytics events and are not indexed by search engines.

## Requirements

### Must

| # | Feature | Details |
|---|---|---|
| M1 | Footer link | Every page's footer has a link "Suggest a venue · Report a bug" next to "Connect your AI", to `/<lang>/feedback`. |
| M2 | Feedback page | `/<lang>/feedback` shows a form, open to every visitor, logged in or not. |
| M3 | Message type | The form starts with a choice of three types: "Suggest a venue" (default), "Report a bug", "Other". |
| M4 | Venue fields | Type "Suggest a venue" shows three more fields: venue name (required), city (optional), website (optional, must look like a web address when filled). The other types don't show them. |
| M5 | Message | A message field (multi-line), required for "Report a bug" and "Other", optional for "Suggest a venue"; 2000 characters at most. |
| M6 | E-mail for an answer | An optional e-mail field ("so we can answer you"). Logged in: it's filled with the visitor's e-mail, they can change or clear it. Filled: it must be a valid e-mail. |
| M7 | Sending | "Send" checks the fields on the server; wrong or missing fields → the form stays filled and each wrong field shows its message. Right → the message is stored and the page shows a thank-you message with a "Send another message" button. |
| M8 | Context stored | Each message also stores the page language, the date and time, the logged-in visitor's account (when logged in) and the browser's user agent (to help with bugs). |
| M9 | Spam: hidden field | The form has a field hidden from people; when it's filled (a robot), the page answers as if it worked but nothing is stored. |
| M10 | Spam: rate limit | At most 5 messages per 10 minutes per IP; above that the form shows "Too many messages, try again in a few minutes." and nothing is stored. |
| M11 | Admin password | `ADMIN_PASSWORD` in the environment opens the admin part. Not set (or empty) → every `/<lang>/admin…` page is a 404. |
| M12 | Admin login | `/<lang>/admin` without a valid admin cookie shows a password form. Right password → a signed cookie (httpOnly, secure in prod, 7 days) and the messages page. Wrong → "Wrong password." |
| M13 | Admin login: rate limit | At most 5 password tries per minute per IP; above that "Too many tries, wait a minute." |
| M14 | Admin cookie | The cookie can't be forged or reused after it expires; changing `ADMIN_PASSWORD` makes every existing cookie invalid. |
| M15 | Messages list | The admin page lists every message, newest first: type, status, date and time, venue name / city / website (venue suggestions), message, e-mail (as a `mailto:` link), language, user agent, and whether the sender was logged in. |
| M16 | Filters | Two dropdowns above the list: type (All, Suggest a venue, Report a bug, Other) and status (All, New, Read, Done). Default: all types, all statuses. The title shows how many messages are new ("Messages · 3 new"). |
| M17 | Status | Each message has a status: new (when it arrives), read, done. Each message shows buttons to set it to the other statuses. |
| M18 | Delete | Each message has a delete button, with a confirmation ("Delete this message?"). |
| M19 | Admin logout | A "Log out" button clears the admin cookie and shows the password form. |
| M20 | Admin not indexed | The admin pages tell search engines not to index them (`noindex`). The footer has no link to them. |
| M21 | Analytics (public form) | `feedback-link` (footer link), `feedback-type` (type chosen, data `type`), `feedback-submit` (Send, data `type`), `feedback-sent` (stored, data `type`), `feedback-again` ("Send another message"). Never the e-mail, the venue or the message text. |
| M22 | Translations | Every text of the footer link and the feedback page exists in EN / FR / NL. |

### Should
None.

## Screens

### Footer (every page)

```
Connect your AI · Suggest a venue · Report a bug
Created by Louis de Decker · supertoaster.be · v0.1.x · Events updated on …
```

#### Content
- The new link after "Connect your AI", on the same line (M1).

#### Actions
- **Suggest a venue · Report a bug** (click) → `/<lang>/feedback` (M1, `feedback-link`)

#### States and messages
- Same on every page, logged in or not.

### Feedback page `/<lang>/feedback`

```
┌──────────────────────────────────────────────┐
│ Suggest a venue · Report a bug               │
│ A venue missing? Something broken? Tell us.  │
│                                              │
│ Type        [ Suggest a venue          ▾ ]   │
│ Venue name* [                            ]   │  ← only for "Suggest a venue"
│ City        [                            ]   │
│ Website     [ https://                   ]   │
│ Message     [                            ]   │
│             [                            ]   │
│ Your e-mail [ (optional)                 ]   │
│             so we can answer you              │
│                                   [ Send ]   │
└──────────────────────────────────────────────┘
```

#### Content
- Title "Suggest a venue · Report a bug", one line of intro, the form (M3–M6).

#### Actions
- **Type** (dropdown) → shows / hides the venue fields, changes whether the message is required (M3, M4, M5,
  `feedback-type` with `type`)
- **Venue name, City, Website, Message, Your e-mail** (type) → nothing until Send
- **Send** (click, or Enter in a one-line field) → checks and stores (M7, `feedback-submit` with `type`; stored →
  `feedback-sent` with `type`)
- **Send another message** (click, after a success) → an empty form, type "Suggest a venue" (`feedback-again`)

#### States and messages
- Sending: the Send button is disabled and reads "Sending…".
- Success: "Thank you! Your message was sent." + [Send another message].
- Field errors, under the field: "Enter the venue's name.", "Enter a message.", "Enter a valid web address.",
  "Enter a valid e-mail address.", "2000 characters at most."
- Too many: "Too many messages, try again in a few minutes." (M10)
- Server error: "Something went wrong, try again later."

### Admin: password page `/<lang>/admin` (no valid cookie)

```
┌──────────────────────────────┐
│ Admin                        │
│ Password [               ]   │
│                   [ Log in ] │
└──────────────────────────────┘
```

#### Content
- Title "Admin", a password field, "Log in".

#### Actions
- **Log in** (click, or Enter) → checks the password (M12, M13)

#### States and messages
- "Wrong password.", "Too many tries, wait a minute."
- `ADMIN_PASSWORD` not set → 404 (M11).

### Admin: messages `/<lang>/admin` (valid cookie)

```
┌───────────────────────────────────────────────────────┐
│ Messages · 3 new                           [Log out]  │
│ [ All types ▾ ] [ All statuses ▾ ]                    │
│ ┌───────────────────────────────────────────────────┐ │
│ │ Suggest a venue · NEW · 17 Dec 2026 14:05         │ │
│ │ Het Depot — Leuven — https://hetdepot.be          │ │
│ │ "They have great concerts"                        │ │
│ │ jane@example.com · FR · logged in · Mozilla/5.0…  │ │
│ │ [Mark read] [Mark done]              [🗑 Delete]   │ │
│ └───────────────────────────────────────────────────┘ │
│ …                                                     │
└───────────────────────────────────────────────────────┘
```

#### Content
- Title "Messages · N new", the filters, one block per message (M15), newest first.

#### Actions
- **Type filter / Status filter** (dropdowns) → the list shows only the matching messages (M16)
- **Mark new / Mark read / Mark done** (click; the two statuses the message doesn't have) → sets its status (M17)
- **Delete** (click) → confirmation "Delete this message?" [Cancel] [Delete] → removed (M18)
- **E-mail** (click) → opens the mail app (`mailto:`)
- **Website** (click) → the venue's site in a new tab
- **Log out** (click) → back to the password page (M19)
- No analytics events on these pages (principle).

#### States and messages
- No messages (or none for the filters): "No messages."
- The cookie expired while the page was open: the next action shows the password page.

## Data
- New table `feedback_messages`: id, type (venue / bug / other), status (new / read / done), venue name, venue city,
  venue website, message, e-mail, user (the visitor's account when logged in; emptied when that account is deleted),
  language, user agent, created at, updated at.
- The admin cookie is not stored in the database: it's signed with the server's secret and carries its expiry date.

## Limits and edge cases
- Field lengths: venue name 200, city 100, website 500, message 2000, e-mail 254, user agent kept to 500.
- A website without `http(s)://` ("hetdepot.be") is accepted and stored with `https://` in front.
- The rate limits are in memory, per container: a restart resets them (one container in prod, enough).
- Two tabs of the admin page: a status change in one shows in the other at its next reload.
- A deleted message is gone for good (no bin).

## Open questions
- 🔲 every item of the briefing's "Claude's decisions": reviewed with the user after the build

## Later
- A mail to the owner when a message arrives.
- Answering a message from the admin page.
- A link from a message to the event or page where the bug was seen.
- A captcha, if the honeypot and the rate limit aren't enough.
