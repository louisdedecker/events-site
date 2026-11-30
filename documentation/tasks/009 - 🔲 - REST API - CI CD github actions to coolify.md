# 009 - REST API: CI/CD, push to `main` → GitHub Actions → Coolify

> Branch: the repo's default branch is **`main`** (not `master`), so everything here uses `main`.
> Prerequisite: the app already exists as a Coolify application and deploys by hand (task 008).
> The GitHub remote `origin` already exists (`git@github.com:louisdedecker/bel-events.git`); step 1 only pushes.

## High-level overview

Every push to `main` runs automatic **checks** on GitHub's machines. Only if they all pass, GitHub tells Coolify to
**deploy**. A broken commit never reaches the VPS.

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
Coolify (VPS): git pull → docker build → run migrations → start new container → switch traffic
```

Pull requests run the same **check** job but never deploy.

### Terms

| Term | Meaning |
|---|---|
| **CI** (continuous integration) | every change is checked automatically (build, tests) |
| **CD** (continuous deployment) | every change that passes is deployed automatically |
| **workflow** | a YAML file in `.github/workflows/`: *when* (`on:`) and *what* (`jobs:`) |
| **job** / **step** | a job runs on a fresh virtual machine (a *runner*); its steps run one after the other |
| **secret** / **variable** | values stored in the GitHub repo settings, injected into the workflow. Secrets are hidden in logs |
| **service container** | a Docker container started next to a job, here a PostgreSQL for the tests |

---

## Why this design (and not the others)

| Option | How | Verdict |
|---|---|---|
| **A. Coolify auto-deploy only** | Coolify's GitHub App gets a webhook on each push and deploys | simplest, but deploys **without checks**: a commit that doesn't build or fails tests goes live (or the build fails on the VPS) |
| **B. Actions checks, then Actions triggers Coolify** | Coolify auto-deploy **off**; the last job calls Coolify's deploy API | **chosen**: checks first, Coolify still does the build and the deploy as today |
| C. Actions builds the Docker image, pushes it to GHCR, Coolify pulls it | Coolify deploys a ready image | the VPS doesn't spend CPU on builds, but more moving parts (registry, image tags, credentials). Worth it later if builds slow down n8n |

---

## Steps

### 0. The npm scripts the workflow runs

The workflow runs **the same `npm run …` scripts you run on your Mac**, never its own `npx …` commands. Then
"green on my Mac" means "green in CI", and if a command changes (a new flag, an extra step), you change it once in
`package.json` and the workflow follows.

The project must provide these scripts in `package.json`. They were added in task 002 and task 003. If one is
missing when you do this task, add it **before** writing the YAML:

| Script | Command | Used by CI for |
|---|---|---|
| `lint` | `eslint` | code style and common bugs |
| `typecheck` | `next typegen && tsc --noEmit` | type errors. `next typegen` first: Next generates global types (`LayoutProps`…) into `.next/`, so a plain `tsc` fails on a fresh clone, which is what a CI runner is |
| `db:generate` | `drizzle-kit generate` | the "schema changed without a migration?" check |
| `db:migrate` | `drizzle-kit migrate` | proves every migration applies on an empty database |
| `test` | `vitest run` | unit and integration tests (one run, no watch mode) |
| `build` | `next build` | proves the production build works |

Check that each one passes on your Mac, in the order CI runs them:

```bash
npm run lint && npm run typecheck && npm run db:generate && npm run db:migrate && npm test && npm run build
```

### 1. Put the repo on GitHub

The private repository and the remote already exist (`git@github.com:louisdedecker/bel-events.git`). Push:

```bash
git push -u origin main
```

Check first that no secret is committed: `.env*.local` must be in `.gitignore` (task 003).

### 2. Connect Coolify to the repo, with auto-deploy OFF

1. Coolify → **Sources** → add a **GitHub App** (Coolify walks you through creating it). It lets Coolify clone the
   private repo. Give it access to this repository only.
2. In the application (task 008): source = that GitHub App, branch `main`.
3. Application → **Advanced** → **Auto Deploy: OFF**. Otherwise Coolify deploys on every push **and** Actions
   triggers a second deploy, and the checks are skipped.

### 3. Create a Coolify API token

1. Coolify → **Keys & Tokens** → **API tokens** → create one named `github-actions`, with the **deploy** permission
   only (least privilege: if it leaks, it can deploy but not read your env variables or delete resources).
2. Check the API is enabled in Coolify's settings.
3. Note the application's **UUID** (in its URL in the Coolify dashboard, or on its Webhooks page, which also shows the
   exact deploy URL).

Test it from your Mac before writing any YAML:

```bash
curl -H "Authorization: Bearer <token>" "https://<coolify-domain>/api/v1/deploy?uuid=<app-uuid>&force=false"
# → JSON with a deployment uuid, and a new deployment appears in Coolify
```

> GitHub's runners call Coolify from the internet, so the Coolify dashboard domain must be reachable from outside.
> If you lock the dashboard behind a VPN or IP allowlist later, this step needs a different approach (option A, or
> a self-hosted runner on the VPS).

### 4. Store the values in GitHub

Repo → **Settings** → **Environments** → create **`production`**, then in it:

| Kind | Name | Value |
|---|---|---|
| Secret | `COOLIFY_TOKEN` | the token from step 3 |
| Variable | `COOLIFY_URL` | `https://<coolify-domain>` |
| Variable | `COOLIFY_APP_UUID` | the app UUID |

Why an **environment**: its secrets are given only to jobs that declare `environment: production` (the deploy job),
not to the check job that runs on pull requests. You can also add *deployment protection rules* there (e.g. "only
from `main`").

The app's own secrets (`DATABASE_URL`, `EVENTS_FETCH_TOKEN`…) stay in **Coolify**. GitHub never sees them.

### 5. The workflow file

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
        image: postgres:18-alpine       # same major version as dev and prod (task 003)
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
      EVENTS_DATA_DIR: ./test/fixtures/scraped  # small sample JSON files, committed (task 005)

    steps:
      - uses: actions/checkout@v5       # use the latest major versions when you write it
      - uses: actions/setup-node@v5
        with:
          node-version: 22              # same as the Dockerfile (task 008: node:22-alpine); Map.groupBy needs 21+
          cache: npm

      - run: npm ci                     # exact versions from package-lock.json
      - run: npm run lint
      - run: npm run typecheck          # next typegen + tsc: type errors fail the build

      - name: Schema changed without a migration?
        run: |
          npm run db:generate
          git diff --exit-code drizzle/ || (echo "Run npm run db:generate and commit the migration" && exit 1)

      - run: npm run db:migrate         # also proves every migration applies on an empty database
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

- **`needs: check`** makes the jobs sequential. Without it, both jobs start in parallel.
- **`if:`** keeps pull requests from deploying.
- **`--fail-with-body`**: without it, `curl` exits OK even when Coolify answers 401 or 500, and the job would be
  green while nothing was deployed.
- **The migration check** catches the classic mistake: editing `src/db/schema.ts` and forgetting
  `npm run db:generate`. `drizzle-kit generate` creates a file only when the schema differs from the last migration.
- **`npm ci`** instead of `npm install`: installs exactly what's in `package-lock.json` and fails if the lock file is
  out of date.

### 6. Migrations on deploy (reminder)

Migrations run **on the VPS**, as part of the Coolify deploy (task 008), not from GitHub: GitHub has no access to
the prod database, and shouldn't. The order matters: **migrate, then start the new version**. If the migration fails,
the old container keeps running.

### 7. Optional: wait for the deploy result

The API call returns as soon as Coolify **queues** the deployment, so the green check means "checks passed and the
deploy started", not "the deploy succeeded". Coolify can notify you of failed deployments (Settings →
Notifications: email, Discord, Telegram…). Turn that on. Later, the deploy job can poll Coolify's deployment status
with the returned deployment uuid.

### Rolling back

Coolify keeps the previous images: application → **Deployments** → redeploy an earlier one. Or `git revert` the bad
commit and push, which goes through the checks like any change. A migration is **not** rolled back by redeploying old
code: that's why migrations should only add things (new column, new table) in one deploy, and remove old things in a
later one.

---

## Done when

- [ ] `package.json` has the `lint`, `typecheck`, `db:generate`, `db:migrate`, `test` and `build` scripts, they all
  pass on the Mac, and the workflow calls them (no `npx` commands of its own)
- [ ] Repo on GitHub, private, no secrets committed
- [ ] Coolify deploys from the GitHub App, **auto-deploy off**
- [ ] A push to `main` → check job green → deploy job green → new version live in Coolify
- [ ] A push with a failing test → check job red → **no** deployment in Coolify
- [ ] A pull request runs the check job only
- [ ] Changing `schema.ts` without a migration fails the check
- [ ] Coolify notifies you when a deployment fails
