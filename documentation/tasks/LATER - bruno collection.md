# LATER: Bruno collection for the API

> **Status: later.** Not planned yet. Decided 2026-11-28: replace the Paw file (`documentation/events-api.paw`) with
> a **Bruno** collection, because Paw stores its requests in a binary Core Data file that Claude Code can't safely
> edit and git can't diff. Source for the requests: `documentation/api-endpoints.md`.

## High-level overview

[Bruno](https://www.usebruno.com) is a free, open-source desktop app for calling REST APIs, with a visual UI close to
Paw / Postman. The difference that matters here: a Bruno collection is **a folder of plain-text files** (`.bru`), one
file per request. So:

- the collection lives in the repo and is committed, like the code
- git shows readable diffs when a request changes
- Claude Code can create and update the requests every time it creates or changes an endpoint, in the same task as
  `api-endpoints.md`

What this task will do:

1. create the collection folder (proposal: `bruno/` at the repo root) with `bruno.json`
2. one environment per place the app runs: `local` (`http://localhost:3000`) and `production` (Coolify domain)
3. one request per endpoint in `api-endpoints.md`: `GET /api/health`, `GET /api/events` (with its params),
   `POST /api/events/fetch` (with the Bearer token)
4. keep the token **out of git** (Bruno secrets / a gitignored `.env` in the collection folder)
5. add a rule to `CLAUDE.md`: every new or changed endpoint also gets its `.bru` request updated
6. remove `documentation/events-api.paw` once the collection works (ask first)

## A little more in depth

### Folder layout (proposal)

```
bruno/
├── bruno.json                  # collection definition (name, version)
├── .env                        # secrets, gitignored: EVENTS_FETCH_TOKEN=...
├── environments/
│   ├── local.bru
│   └── production.bru
├── health/
│   └── get health.bru
└── events/
    ├── get events.bru
    └── post events fetch.bru
```

### `bruno.json`

```json
{
  "version": "1",
  "name": "bel-events",
  "type": "collection",
  "ignore": ["node_modules", ".git"]
}
```

### Environments

`environments/local.bru`:

```
vars {
  baseUrl: http://localhost:3000
  fetchToken: {{process.env.EVENTS_FETCH_TOKEN}}
}
```

`{{process.env.X}}` reads the collection's `.env` file, so the token never ends up in a committed file.
`production.bru` is the same with the Coolify domain (and the prod token in the same `.env`, under another name).

### A request: `events/get events.bru`

```
meta {
  name: GET events
  type: http
  seq: 1
}

get {
  url: {{baseUrl}}/api/events?venue=ab&language=fr
  body: none
  auth: none
}

params:query {
  venue: ab
  language: fr
  ~languages: fr
}
```

(A `~` in front of a param disables it, so the alias `languages` is there to try but not sent.)

### The import: `events/post events fetch.bru`

```
meta {
  name: POST events fetch
  type: http
  seq: 2
}

post {
  url: {{baseUrl}}/api/events/fetch
  body: none
  auth: bearer
}

auth:bearer {
  token: {{fetchToken}}
}
```

### Optional: checks

Bruno can run small assertions after a request (`assert { res.status: eq 200 }`), and run the whole collection from
the command line (`npx @usebruno/cli run --env local`). That could later become a smoke test after a deploy
(task 00009), but it's not part of this task.

## Open questions (when planning)

- folder name: `bruno/` at the root, or `documentation/bruno/`?
- `.gitignore`: add `bruno/.env`
- does the prod environment get its own token variable, or just a different `.env`?
