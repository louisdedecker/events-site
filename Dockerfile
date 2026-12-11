# Production image of the app, built by Coolify (Build Pack: Dockerfile), task 008.

# 1. build: everything needed to compile
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# 2. run: only what the server needs (no TypeScript, no dev tools)
FROM node:22-alpine AS run
WORKDIR /app
# HOSTNAME=0.0.0.0: listen on every network interface of the container, otherwise the proxy can't reach it
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
# the migrator (run before the server, see CMD) and the SQL migrations it applies
COPY --from=build /app/scripts/migrate.mjs ./scripts/migrate.mjs
COPY --from=build /app/drizzle ./drizzle
# standalone only copies the drizzle-orm / pg files the app uses; the migrator isn't one of them
COPY --from=build /app/node_modules/drizzle-orm ./node_modules/drizzle-orm
COPY --from=build /app/node_modules/pg ./node_modules/pg
USER node
EXPOSE 3000
# migrations first: if one fails, the server never starts, the health check fails, Coolify keeps the old container.
# `exec`: node replaces sh as the main process, so it gets Coolify's stop signal (SIGTERM) and shuts down cleanly
CMD ["sh", "-c", "node scripts/migrate.mjs && exec node server.js"]
