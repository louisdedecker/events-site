# Feature 006: legal / about page

Part: website

## What it should do
- A legal / about page, with its text in 3 languages (EN, FR, NL).
- It covers what the site does and what it doesn't do.
- It gives an e-mail address that users can write to for requests such as deleting their account.
- That e-mail address is a value in the `.env` file.

## From the brainstorm
- ✅ why: my own initiative, nobody asked for it
- ✅ one page with sections, linked from the footer
- ✅ who is responsible for the site and the visitors' data: a value in the `.env` file too, not written in the code
- 🔲 address `/<lang>/about`, title "About and legal"
- ✅ four sections: what the site does, what it doesn't do, your data, contact; links to them at the top
- 🔲 what people can write for: delete their account, get a copy of their data or correct it, report wrong information or
  ask to remove an event, any other question
- 🔲 variable names: `CONTACT_EMAIL` and `LEGAL_NAME`, in `.env.local` (dev) and Coolify (prod)
- 🔲 a deletion request is handled by hand; a "delete my account" button is a later feature
- 🔲 the date of the last change at the bottom of the page

### Approaches
- ✅ one page, sections: one footer link and one text to keep up to date, a section can be linked directly
  (`/about#privacy`); a longer page
- 🔲 two pages, `/about` and `/privacy`: easier to give as a privacy policy (app stores later); two texts per language
- 🔲 one page, folded sections: short on a phone; the legal text is hidden until tapped

## Screens
| | Screen | What it is for |
|---|---|---|
| ✅ | Legal / about page, and its link in the footer | read what the site does, doesn't do and stores, and find who to write to |

**Click an image to open that screen in the clickable prototype** ([wireframes.html](wireframes.html)).

### Legal / about page
[![The legal / about page on a computer](wireframes/main.png)](wireframes.html#main)
[![The legal / about page on a phone](wireframes/main-phone.png)](wireframes.html#main)
- jump to a section with the links at the top
- write to the contact address (dashed boxes: values from `.env`)
- open the page from the footer of every page
- the wording is a draft: the final text, in the 3 languages, is written in the spec

## Notes
- Found in the code, for the text: each login stores the IP address and browser; a feedback message stores the browser;
  opening a preview can load Deezer's player, which sets Deezer's cookies without a consent step; visitors can't delete
  their account themselves.
- Not checked by a lawyer: Belgian and GDPR obligations (how long data is kept, consent for Deezer's cookies, the
  publisher's details).
- Legal: this feature creates the legal / about page (EN, FR, NL); later features update it.
- From feature 005 (MCP authentication), what the page must say:
  - connected AI apps: stored per account, with the app's name and web address, the day it was allowed and its tokens (as a
    hash). Removed with "Disconnect" on the profile or with the account
  - once the user clicks "Allow", the AI app receives their marks: the events they're interested in or have seen, the artists
    they like and dislike. It can change them. Never the e-mail address. What the AI app then does with them is up to its
    maker (Anthropic, OpenAI…)
  - the event cards in the chat can load Deezer's player and Apple's song clips: those companies then see the visitor's IP
    address, as with the preview on the site
- From feature 007 (backup DB, M15), what the page must say, in EN, FR and NL:
  - backups: the database is copied every night. Data a visitor deletes, or asks to delete, stays in these backups for up
    to 30 days, then it is gone there too
  - Cloudflare stores the backups, in the EU, in a private space
  - the owner can have a copy of the data, e-mail addresses included, on their own computer for development. That copy
    isn't covered by the 30 days: it stays until it is replaced or removed
- Analytics: add Umami events for every clickable item and every action that matters in this feature
