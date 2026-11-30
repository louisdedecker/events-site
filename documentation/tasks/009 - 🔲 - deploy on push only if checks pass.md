# 009 - deploy on push, only if all checks pass

> Starting point (task 008 ✅): the repo is on GitHub, Coolify clones it through its GitHub App, builds the
> `Dockerfile`, runs the migrations before the server starts, and has a health check on `/api/health`. The site is
> live at https://bel-events.supertoaster.be.
>
> This task adds a **gate**: Coolify deploys a commit **only if** lint, types, migrations, tests and build all pass
> on GitHub first.

## High-level overview

```
git push main
   │
   ▼
GitHub Actions ── job "check" ─────────────────────────────────────────────┐
   │  npm ci → lint → typecheck → migration check → tests (with a throwaway │
   │  PostgreSQL) → next build                                              │
   │                                                                        │ fails → red ✗, email, nothing deployed
   ▼ passes                                                                 │
GitHub Actions ── job "deploy" ── curl Coolify API "deploy app <uuid>" ─────┘
   │
   ▼
Coolify (VPS): same deploy as today (task 008)
```

Pull requests run the same **check** job but never deploy.

### Why: what the health check already catches, and what it doesn't

Task 008's health check already stops some bad commits: if the new container doesn't answer `/api/health`, Coolify
keeps the old one. Without this task, Coolify's **Auto Deploy** (on by default with the GitHub App) deploys every push
with no checks:

| Bad commit | Today (auto-deploy, no checks) | With task 009 |
|---|---|---|
| doesn't build | build fails on the VPS, the old version keeps running ✅ | stopped on GitHub, the VPS does nothing ✅ |
| a migration fails | server doesn't start, health check fails, old version keeps running ✅ | caught before deploy ✅ |
| builds, but a **test fails** (a bug) | **goes live** ❌ | stopped, never deployed ✅ |
| `schema.ts` changed **without a migration** | **goes live**, code and prod tables don't match ❌ | stopped ✅ |

So this task is mostly about the last two rows: your tests become the gate to prod.

### Terms

| Term | Meaning |
|---|---|
| **CI** (continuous integration) | every change is checked automatically (build, tests) |
| **CD** (continuous deployment) | every change that passes is deployed automatically |
| **workflow** | a YAML file in `.github/workflows/`: *when* (`on:`) and *what* (`jobs:`) |
| **job** / **step** | a job runs on a fresh virtual machine (a *runner*); its steps run one after the other |
| **secret** / **variable** | values stored in the GitHub repo settings, injected into the workflow. Secrets are hidden in logs |
| **service container** | a Docker container started next to a job, here a PostgreSQL for the tests |

### Other options (not chosen)

| Option | Verdict |
|---|---|
| Keep Coolify auto-deploy + a checks-only workflow | warns you, but the deploy happens anyway: not a gate |
| Actions builds the Docker image, pushes it to GHCR, Coolify pulls it | the VPS spends no CPU on builds, but more moving parts (registry, tags, credentials). Later, if builds slow down n8n |

---

## Steps

### 1. The npm scripts the workflow runs

The workflow runs **the same `npm run …` scripts you run on your Mac**, never its own `npx …` commands: "green on my
Mac" means "green in CI", and a changed command is changed once, in `package.json`. They all exist already:

| Script | Command | Used by CI for |
|---|---|---|
| `lint` | `eslint` | code style and common bugs |
| `typecheck` | `next typegen && tsc --noEmit` | type errors (`next typegen` first: a fresh clone has no `.next/` types) |
| `db:generate` | `drizzle-kit generate` | the "schema changed without a migration?" check |
| `db:migrate` | `drizzle-kit migrate` | proves every migration applies on an empty database |
| `test` | `vitest run` | unit and integration tests (one run, no watch mode) |
| `build` | `next build` | proves the production build works |

Check they pass on the Mac, in CI order:

```bash
npm run lint && npm run typecheck && npm run db:generate && npm run db:migrate && npm test && npm run build
```

### 2. Create a Coolify API token

1. Coolify → **Keys & Tokens** → **API tokens** → create `github-actions`, permission **deploy** only (least
   privilege: if it leaks, it can deploy but not read env variables or delete resources).
2. Check the API is enabled in Coolify's **Settings**.
3. Note `bel-events-app`'s **UUID** (in its URL in the dashboard, or on its **Webhooks** page, which also shows the
   exact deploy URL).

Test from the Mac (this deploys the current `main`, harmless):

```bash
curl -H "Authorization: Bearer <token>" "https://<coolify-domain>/api/v1/deploy?uuid=<app-uuid>&force=false"
# → JSON with a deployment uuid, and a new deployment appears in Coolify
```

> GitHub's runners call Coolify **from the internet**: the Coolify dashboard needs a public domain with HTTPS. If you
> later lock it behind a VPN or IP allowlist, this needs another approach (a self-hosted runner on the VPS).

### 3. Store the values in GitHub

Repo → **Settings** → **Environments** → create **`production`**, then in it:

| Kind | Name | Value |
|---|---|---|
| Secret | `COOLIFY_TOKEN` | the token from step 2 |
| Variable | `COOLIFY_URL` | `https://<coolify-domain>` |
| Variable | `COOLIFY_APP_UUID` | the app UUID |

Why an **environment**: its secrets go only to jobs that declare `environment: production` (the deploy job), not to
the check job that runs on pull requests.

The app's own secrets (`DATABASE_URL`, `EVENTS_FETCH_TOKEN`…) stay in **Coolify**. GitHub never sees them.

### 4. The workflow file

```yaml
# .github/workflows/ci-deploy.yml
name: CI / deploy

on:
  push:
    branches: [main]
  pull_request:

# Never run two deploys at the same time; a newer push waits for the running one.
concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: false

jobs:
  check:
    runs-on: ubuntu-latest

    services:
      postgres:                         # throwaway DB for integration tests, deleted after the job
        image: postgres:18-alpine       # same major version as dev and prod
        env:
          POSTGRES_USER: bel_events
          POSTGRES_PASSWORD: bel_events
          POSTGRES_DB: bel_events
        ports: ["5432:5432"]
        options: >-
          --health-cmd "pg_isready -U bel_events"
          --health-interval 5s --health-timeout 5s --health-retries 10

    env:                                # dummy values: src/lib/env.ts refuses to start without them
      DATABASE_URL: postgres://bel_events:bel_events@localhost:5432/bel_events
      EVENTS_FETCH_TOKEN: ci-only-not-a-real-token-0123456789abcdef
      EVENTS_DATA_DIR: ./test/fixtures/scraped  # small sample JSON files, committed

    steps:
      - uses: actions/checkout@v5       # use the latest major versions when you write it
      - uses: actions/setup-node@v5
        with:
          node-version: 22              # same as the Dockerfile (node:22-alpine)
          cache: npm

      - run: npm ci                     # exact versions from package-lock.json
      - run: npm run lint
      - run: npm run typecheck

      - name: Schema changed without a migration?
        run: |
          npm run db:generate
          git diff --exit-code drizzle/ || (echo "Run npm run db:generate and commit the migration" && exit 1)

      - run: npm run db:migrate         # proves every migration applies on an empty database
      - run: npm test                   # test/global-setup.ts creates + migrates the test database
      - run: npm run build

  deploy:
    needs: check                        # only runs if "check" passed
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    environment: production
    steps:
      - name: Trigger Coolify deployment
        run: |
          curl --fail-with-body -sS \
            -H "Authorization: Bearer ${{ secrets.COOLIFY_TOKEN }}" \
            "${{ vars.COOLIFY_URL }}/api/v1/deploy?uuid=${{ vars.COOLIFY_APP_UUID }}&force=false"
```

Things to notice:

- **`needs: check`** is the gate: without it, both jobs start in parallel and deploy happens even if tests fail.
- **`if:`** keeps pull requests from deploying.
- **`--fail-with-body`**: without it, `curl` exits OK even when Coolify answers 401 or 500, and the job would be
  green while nothing was deployed.
- **The migration check** catches editing `src/db/schema.ts` and forgetting `npm run db:generate`:
  `drizzle-kit generate` creates a file only when the schema differs from the last migration.
- **`npm ci`** instead of `npm install`: installs exactly `package-lock.json` and fails if it is out of date.

### 5. Turn Coolify's auto-deploy OFF (in this order)

`bel-events-app` → **Advanced** → **Auto Deploy: OFF**. Otherwise Coolify deploys on every push **anyway**, before the
checks finish, and the gate does nothing.

Order matters, so there is never a moment with no deploys at all:
1. push the workflow (step 4) with auto-deploy still on, and watch the **deploy** job turn green and a deployment
   appear in Coolify (you'll see two deploys for that push: Coolify's own and the one from Actions; that's fine once);
2. **then** turn auto-deploy off;
3. push a small change: exactly **one** deployment, started by Actions.

### 6. Get told when a deploy fails

The API call returns as soon as Coolify **queues** the deployment: a green deploy job means "checks passed and the
deploy started", not "the deploy succeeded". Coolify → **Settings → Notifications** (email, Discord, Telegram…):
turn on **deployment failed**.

### Rolling back

Coolify keeps the previous images: application → **Deployments** → redeploy an earlier one. Or `git revert` the bad
commit and push, which goes through the checks like any change. A migration is **not** rolled back by redeploying old
code: migrations should only add things (new column, new table) in one deploy, and remove old things in a later one.

---

## Done when

- [ ] the 6 npm scripts pass on the Mac, and the workflow calls them (no `npx` commands of its own) 🔲
- [ ] Coolify API token (deploy only) + `production` environment in GitHub with `COOLIFY_TOKEN`, `COOLIFY_URL`, `COOLIFY_APP_UUID` 🔲
- [ ] a push to `main` → check job green → deploy job green → new version live 🔲
- [ ] Coolify **Auto Deploy: OFF**, and a push gives exactly one deployment 🔲
- [ ] a push with a failing test → check job red → **no** deployment in Coolify 🔲
- [ ] a pull request runs the check job only 🔲
- [ ] changing `schema.ts` without a migration fails the check 🔲
- [ ] Coolify notifies you when a deployment fails 🔲
