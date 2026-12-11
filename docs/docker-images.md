# Lightweight Docker images

Rules for **every** Docker image in this project (the app's `Dockerfile`, a future worker, a script container…).
An agent that writes or changes a `Dockerfile`, `.dockerignore` or `next.config.ts` follows this file.

Current reference: the app image `bel-events-app` is **~350 MB** (`docker images`). A change that makes it grow by
more than ~20 MB must say why in its task / feature document.

## The rules

1. **Alpine base, pinned major version**: `node:22-alpine`, `postgres:18-alpine`. Never `node:22` (Debian, ~1 GB)
   or `latest` for something we build on.
2. **Multi-stage build**: a `build` stage with every dependency (TypeScript, dev tools, `npm ci`), and a `run`
   stage that starts from a **fresh** base image and only `COPY --from=build` what the server needs at runtime.
   Nothing from `build` reaches `run` unless it is listed.
3. **Next.js `output: "standalone"`** in `next.config.ts`: `.next/standalone` holds `server.js` + only the
   `node_modules` files the app imports. The `run` stage copies that, never the full `node_modules`.
4. **Copy what standalone leaves out, by name, and only that**:
   - `.next/static` → `./.next/static`, `public` → `./public` (standalone never includes them)
   - a package used only by a script outside the app (e.g. the migrator: `node_modules/drizzle-orm`,
     `node_modules/pg`): copy that one package folder, with a comment saying why
5. **`npm ci`, not `npm install`**: reproducible, uses `package-lock.json`. Copy `package*.json` and run `npm ci`
   **before** `COPY . .`, so Docker reuses the dependency layer when only the code changed.
6. **`.dockerignore`** keeps out at least: `node_modules`, `.next`, `.git`, `.env*`, `data`, `coverage`,
   `*.tsbuildinfo`, editor folders (`.idea`). A new local-only folder (dumps, exports, scraped files) is added there
   in the same task.
7. **No dev tools in the run image**: no `drizzle-kit`, TypeScript, vitest, eslint, `git`, `curl`, build tools
   (`apk add` in the run stage needs a reason in a comment). Dev-only libraries go in `devDependencies`.
8. **No secrets in the image**: no `.env*`, no `ARG`/`ENV` holding a token. Secrets come from Coolify's
   environment variables at runtime.
9. **Run as `node`** (`USER node`), `ENV NODE_ENV=production`, one `CMD` (exec form).
10. **Third-party images** (Mailpit, PostgreSQL…): prefer the `-alpine` or official slim tag; check its size with
    `docker images` before adopting it.

## Template (the app's current `Dockerfile`)

```dockerfile
# 1. build: everything needed to compile
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# 2. run: only what the server needs
FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
# + only the extra folders / packages the runtime needs, each with a comment
USER node
EXPOSE 3000
CMD ["node", "server.js"]
```

## Check before committing a Docker change

```bash
docker build -t bel-events-app .                     # must build
docker images bel-events-app --format '{{.Size}}'    # compare with ~350 MB above
docker run --rm bel-events-app du -sh /app/node_modules   # standalone node_modules, should stay small
docker history bel-events-app                        # which layer grew
```

- the size went up noticeably → find the layer with `docker history`, then fix it (a missing `.dockerignore`
  entry, a whole `node_modules` copied, a dev dependency in `dependencies`…)
- update the reference size at the top of this file when it changes for a good reason
