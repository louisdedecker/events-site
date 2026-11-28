# Local development database (Docker)

How the **dev** PostgreSQL of bel-events runs on the Mac, and how to use it day to day.
Setup decisions and the prod database: task 00003 (`tasks/00003 - REST API - postgresql setup.md`).

| | |
|---|---|
| Software | PostgreSQL **18** (`postgres:18-alpine`), in a Docker container |
| Defined in | `docker-compose.yml` (repo root, committed, **dev only**: Coolify ignores it) |
| Address | `localhost:5434` |
| Database / user / password | `bel_events` / `bel_events` / `bel_events` |
| `DATABASE_URL` (`.env.local`) | `postgres://bel_events:bel_events@localhost:5434/bel_events` |
| Data stored in | Docker volume `20261127events-site_db-data` |

---

## 1. What `docker-compose.yml` is

A **recipe**: it describes the containers the project needs. The file does nothing by itself. The `docker compose`
command reads it and creates or starts the containers. There is one service, `db`:

```yaml
services:
  db:
    image: postgres:18-alpine
    restart: unless-stopped
    environment:
      POSTGRES_DB: bel_events
      POSTGRES_USER: bel_events
      POSTGRES_PASSWORD: bel_events
    ports:
      - "127.0.0.1:5434:5432"
    volumes:
      - db-data:/var/lib/postgresql
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U bel_events -d bel_events"]
      interval: 10s

volumes:
  db-data:
```

| Line | Meaning |
|---|---|
| `image: postgres:18-alpine` | which software to run: official PostgreSQL 18 image (Alpine Linux = small), downloaded from Docker Hub the first time |
| `restart: unless-stopped` | Docker starts it again automatically (when Docker Desktop starts), unless you stopped it yourself |
| `environment: POSTGRES_…` | creates the database, user and password **on the first start only** (empty volume) |
| `ports: "127.0.0.1:5434:5432"` | `<Mac address>:<Mac port>:<container port>`. PostgreSQL listens on 5432 inside the container; the Mac reaches it on `localhost:5434`. `127.0.0.1` = only this Mac, not the local network |
| `volumes: db-data:/var/lib/postgresql` | the data lives in a Docker **volume**, outside the container: it survives stops, restarts and even deleting the container |
| `healthcheck` | every 10 s Docker asks PostgreSQL "do you accept connections?"; the answer is the `healthy` status |

```
docker-compose.yml ──(docker compose up -d db)──▶ container "db"  (PostgreSQL 18)
                                                     └─ data in the volume "db-data"
```

Container vs image vs volume:

| Term | Meaning |
|---|---|
| **image** | the packaged software (`postgres:18-alpine`), read-only, like an installer |
| **container** | a running copy of an image. Can be deleted and recreated at any time |
| **volume** | storage managed by Docker, attached to the container. **This is where your data is** |

## 2. Ports on this Mac

```
localhost:5432 → Homebrew PostgreSQL 17   (installed before this project, not ours)
localhost:5433 → kept free for the SSH tunnel to the prod database (task 00003 A4)
localhost:5434 → Docker PostgreSQL 18      ← bel-events dev database
```

Connecting to 5432 by mistake lands you in the Homebrew database: if a table "disappears", check the port first.

## 3. Daily use

Thanks to `restart: unless-stopped` there is almost nothing to do:

1. Docker Desktop is running (whale icon in the menu bar).
2. The database starts by itself. Work as usual: `npm run dev`, DBeaver.

You only edit `docker-compose.yml` to change the setup itself (e.g. adding pgAdmin, task 00010).

### Is it running?

- **Docker Desktop → Containers**: `20261127events-site` → `db-1` with a green dot (start / stop buttons there too)
- **Terminal**, in the project folder: `docker compose ps` → `Up … (healthy)`
- **DBeaver**: the connection opens

### Commands (run them in the project folder)

| Command | Effect |
|---|---|
| `docker compose up -d db` | start (creates the container the first time). `-d` = in the background |
| `docker compose ps` | status |
| `docker compose logs -f db` | follow PostgreSQL's log (`Ctrl+C` to quit) |
| `docker compose stop db` | stop, data kept. Stays stopped until you start it again |
| `docker compose restart db` | restart |
| `docker compose exec db psql -U bel_events bel_events` | SQL prompt in the terminal (`\dt` tables, `\q` quit) |
| `docker compose down` | delete the container, **data kept** in the volume |
| `docker compose down -v` | ⚠️ delete the container **and the volume: all data is lost** |

## 4. Connecting a GUI (DBeaver)

**Database → New Database Connection → PostgreSQL**:

| Field | Value |
|---|---|
| Host | `localhost` |
| Port | **`5434`** |
| Database | `bel_events` |
| Username / Password | `bel_events` / `bel_events` |

**Test Connection** (download the driver the first time) → **Finish**. Name it `bel-events (local)`.
Why DBeaver and not Drizzle Studio or pgAdmin: task 00003, section "Which tool to look at the data".

## 5. Starting from scratch

The `POSTGRES_*` values are only read when the volume is empty. To change them, or to get an empty database:

```bash
docker compose down -v      # ⚠️ deletes all local data
docker compose up -d db     # new empty database with the current settings
```

Then recreate the tables with the migrations (`npm run db:migrate`, task 00004) and re-import events
(`POST /api/events/fetch`, task 00005). This is fine in dev: the local database only holds test data.

## 6. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `Cannot connect to the Docker daemon` | Docker Desktop isn't running: open it and wait for the whale icon to stop moving |
| `port is already allocated` / `address already in use` | something else uses 5434: `lsof -nP -iTCP:5434 -sTCP:LISTEN` shows what |
| `password authentication failed` | wrong port (5432 = Homebrew), or the volume was created with other `POSTGRES_*` values (see §5) |
| `relation "events" does not exist` | the tables aren't created yet: run the migrations (task 00004) |
| status `unhealthy` / container restarting | `docker compose logs db` shows why |
