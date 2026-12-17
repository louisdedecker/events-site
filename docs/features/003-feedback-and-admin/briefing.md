# Feature 003: feedback and admin

Part: website

## What it should do
- A visitor can suggest a location (a venue) that is not on the site yet.
- It's a submission form, something like that.
- A visitor can also report a bug with it.
- The messages are stored in the database.
- An admin part on the site lets me read the messages.
- The admin part is protected by an admin password set in the `.env`.

## Claude's decisions
The user asked Claude Code to take the decisions, write the specs and tasks and build them, then ask the questions
afterwards. Each decision below waits for the user's review.

- 🔲 one form, one page `/<lang>/feedback`, with a type to pick: "Suggest a venue", "Report a bug", "Other"
- 🔲 linked from the footer ("Suggest a venue · Report a bug"), next to "Connect your AI"
- 🔲 open to every visitor, logged in or not; an optional e-mail field so I can answer (a logged-in visitor's e-mail is
  filled in, they can clear it)
- 🔲 "Suggest a venue" asks for the venue's name (required), its city and its website; every type has a message
- 🔲 against spam: a hidden field robots fill in (honeypot) and at most 5 messages per 10 minutes per IP; no captcha
- 🔲 stored in a new table `feedback_messages`, each message with a status: new, read, done
- 🔲 no mail to me when a message arrives (later): I look at the admin page
- 🔲 admin at `/<lang>/admin`: a password page, then the list of messages (newest first), filter by type and status,
  mark read / done, delete
- 🔲 the password is `ADMIN_PASSWORD` in `.env.local` (dev) and in Coolify (prod); not set → the admin part doesn't
  exist (404); a right password gives a signed cookie for 7 days; at most 5 tries per minute per IP
- 🔲 the admin pages are in English only (only I use them), not indexed by search engines, and record no analytics
  events

## Notes
- "How do you send that? Where is it stored?": stored in the local database (PostgreSQL), read in the admin part.
