# 00008 - REST API: deployment on the VPS (next to n8n)


> **Update (Coolify):** the VPS runs Coolify, so most of this document will be rewritten. The app becomes a Coolify application deployed from the git repo (Dockerfile or Nixpacks build), domains and HTTPS are handled by Coolify, env variables are set in the Coolify UI, migrations run as a Coolify *pre/post-deployment command*, and `/data/shared` is mounted as *Persistent Storage* pointing to n8n's volume. The PostgreSQL part is already covered in task 00003.

## High-level overview

Run the Next.js app and its PostgreSQL as **Docker containers** on the VPS that already runs n8n, with:

- the scraped files folder (`/data/shared` in n8n) mounted **read-only** in our app container
- the app only reachable through the **reverse proxy** (HTTPS + rate limiting from `LATER - abuse protection.md`)
- n8n able to call `POST /api/events/fetch` over the internal Docker network

```
internet ──HTTPS──▶ nginx/Caddy ──▶ bel-events-app:3000 (Next.js) ──▶ db:5432 (PostgreSQL)
                                          ▲  reads (read-only)
 n8n container ── writes ──▶ /data/shared volume
      └──── POST http://bel-events-app:3000/api/events/fetch (Docker network)
```

> Open questions from the overview (Docker? which proxy?) must be answered first. This document assumes n8n runs in
> Docker and the proxy is nginx.

---

## Steps in more detail

### 1. Find where n8n's `/data/shared` really is

```bash
docker ps                                   # name of the n8n container
docker inspect <n8n-container> --format '{{json .Mounts}}' | jq
```

You'll see either a **bind mount** (a host folder like `/opt/n8n/shared`) or a **named volume** (like
`n8n_shared`). We mount the same thing in our container.

### 2. Build a small production image

In `next.config.ts`, `output: "standalone"` makes Next.js produce a minimal server (`server.js` + only the needed
`node_modules`), so the image stays small.

```ts
const nextConfig = { output: "standalone" };
export default nextConfig;
```

`Dockerfile` (multi-stage: the build tools don't end up in the final image):

```dockerfile
FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-alpine AS run
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
```

### 3. Production `docker-compose.yml`

Extends the one from task 00003:

```yaml
services:
  app:
    build: .
    container_name: bel-events-app
    restart: unless-stopped
    env_file: .env.production            # EVENTS_FETCH_TOKEN, DATABASE_URL, EVENTS_DATA_DIR=/data/shared
    volumes:
      - /opt/n8n/shared:/data/shared:ro  # ← the path found in step 1; ":ro" = read-only
    ports:
      - "127.0.0.1:3000:3000"            # only nginx (on the host) can reach it
    depends_on:
      db: { condition: service_healthy }
    networks: [default, n8n]

  db:
    # … same as task 00003, WITHOUT the "ports" section in production (only the app needs it)

networks:
  n8n:
    external: true
    name: <n8n's network>               # docker network ls: lets n8n reach http://bel-events-app:3000
```

In production `DATABASE_URL=postgres://events:<password>@db:5432/events`. `db` is the service name, which
Docker resolves as a hostname.

### 4. Migrations on deploy

Run the migrations before (re)starting the app:

```bash
docker compose run --rm app npx drizzle-kit migrate
```

(The standalone image doesn't contain `drizzle-kit`. Either add a small `migrate` stage/service to the Dockerfile,
or use Drizzle's programmatic `migrate()` in a startup script. We'll choose when we get there.)

### 5. Reverse proxy

Add the nginx `server { }` block from `LATER - abuse protection.md`, then HTTPS with Let's Encrypt:

```bash
sudo certbot --nginx -d events.example.com
```

### 6. Deploy procedure (first version: manual)

```bash
ssh vps
cd /opt/bel-events && git pull
docker compose build app
docker compose run --rm app <migrate command>
docker compose up -d
curl -s https://events.example.com/api/health
```

Later this can become a GitHub Action.

### 7. Hook into n8n

Add the HTTP Request node at the end of `scraper - events - loop` (task 00005). That change belongs to the **scraper
project** (its skill `n8n-create-scraper-events-loop`), so it is done there, not here.

---

## Done when

- [ ] `https://<domain>/api/events` returns the same data as the n8n endpoint
- [ ] Port 3000 and 5432 are **not** reachable from outside (`nmap` or `curl` from your Mac → refused)
- [ ] Rate limiting answers `429` through the proxy
- [ ] The n8n loop triggers the import after scraping, and `scrape_files.imported_at` updates every day
- [ ] The nightly `pg_dump` backup (task 00003) runs
