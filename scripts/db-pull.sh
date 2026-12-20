#!/bin/bash
# npm run db:pull: replaces the dev database with the latest backup of the prod database (feature 007, task 3).
#   npm run db:pull                       the newest backup on the VPS
#   npm run db:pull -- <path to a .dmp>   a backup file already downloaded (from Coolify or R2): the VPS isn't used
# How to use it, and the way back: docs/database/local-database.md, section "Prod data on the Mac".
#
# Local only: every write goes through `docker compose exec db` (the container on this Mac), or to the fixed address
# in LOCAL_URL. DATABASE_URL is never read. On the VPS it only lists and reads backup files. The file given is only read.
set -euo pipefail

# The file given, as an absolute path: npm runs this script from the project's folder, INIT_CWD is where it was typed
if [ "$#" -gt 1 ]; then echo "Usage: npm run db:pull [-- <backup file .dmp>]" >&2; exit 1; fi
given="${1:-}"
if [ -n "$given" ] && [ "${given:0:1}" != / ]; then given="${INIT_CWD:-$PWD}/$given"; fi
cd "$(dirname "$0")/.."

DEV=bel_events
NEW=bel_events_pull                # the backup is restored here, next to the dev database
PREVIOUS=bel_events_before_pull    # the dev database that was replaced, kept until the next import
OLDER=bel_events_before_pull_old   # the one kept by the import before, deleted once the swap has worked
LOCAL_URL="postgres://bel_events:bel_events@127.0.0.1:5434/$NEW" # user, password, port: docker-compose.yml
MAX_AGE_HOURS=26

tmp=""
dump=""      # the backup file restored: the copy from the VPS in $tmp, or the file given
remind=false # true once the file given is accepted: it holds real data, the user deletes it
started=false # true once there may be a half-restored database to remove
swapped=false # true once the dev database is replaced

fail() {
  echo "$1" >&2
  exit 1 # → cleanup
}

# Runs on every exit: success, error, Ctrl+C
cleanup() {
  local status=$?
  if [ -n "$tmp" ]; then rm -rf "$tmp"; fi
  if $started && ! $swapped; then
    in_db dropdb -U bel_events --if-exists --force "$NEW" </dev/null >/dev/null 2>&1 ||
      echo "The temporary database $NEW could not be removed: the next db:pull does it." >&2
  fi
  if [ "$status" -ne 0 ] && ! $swapped; then echo "Your dev database was not changed." >&2; fi
  if $remind; then
    echo "$given holds visitors' real data: delete it when you're done (and empty the trash)." >&2
  fi
}
trap cleanup EXIT
trap 'exit 130' INT TERM HUP

# A command inside the local database container. No input, unless the caller redirects one
in_db() { docker compose -f docker-compose.yml exec -T db "$@"; }
sql() { in_db psql -U bel_events -X -q -A -t -v ON_ERROR_STOP=1 "$@" </dev/null; }

# A variable of .env.local (one already set in the terminal wins)
setting() {
  local value="${!1:-}"
  if [ -z "$value" ] && [ -f .env.local ]; then
    value=$(sed -n "s/^$1=//p" .env.local | tail -n 1 | tr -d "\"'\r")
  fi
  echo "$value"
}

# The backup's date, and a warning when it is old (a scheduled backup is missing)
show_date() {
  local label=$1 time=$2 age
  age=$((($(date +%s) - time) / 3600))
  echo "$label: $(date -r "$time" '+%Y-%m-%d %H:%M') ($age h ago)"
  if [ "$age" -ge "$MAX_AGE_HOURS" ]; then
    echo "⚠️ This backup is $age h old: a scheduled backup is missing, check Coolify."
  fi
}

# Only a PostgreSQL "custom format" file (what pg_restore reads) starts with PGDMP. Not a pg-dump-all-….gz
check_format() {
  head -c 5 "$1" | cmp -s - <(printf PGDMP) || fail "$2"
}

# --- Checks ---
if [ -n "$given" ]; then
  if [ ! -f "$given" ] || [ ! -r "$given" ]; then fail "No backup file at $given"; fi
  remind=true
  check_format "$given" "$given isn't a backup of one database (PostgreSQL custom format, pg-dump-postgres-….dmp): \
nothing was imported."
else
  PROD_SSH=$(setting PROD_SSH)
  PROD_BACKUP_DIR=$(setting PROD_BACKUP_DIR)
  if [ -z "$PROD_SSH" ]; then fail "PROD_SSH is empty in .env.local (see .env.example)"; fi
  if [ -z "$PROD_BACKUP_DIR" ]; then fail "PROD_BACKUP_DIR is empty in .env.local (see .env.example)"; fi
fi

# Docker itself can be pointed at another machine: refuse, "local" must mean this Mac
unset COMPOSE_FILE COMPOSE_PROJECT_NAME
case "$(docker context inspect --format '{{.Endpoints.docker.Host}}' 2>/dev/null)" in
  unix://*) ;;
  *) fail "Docker isn't the one of this Mac (DOCKER_HOST or docker context)" ;;
esac
in_db pg_isready -q -U bel_events </dev/null >/dev/null 2>&1 || fail "The local database isn't running: npm run db:up"

# --- 1. The backup file: the one given, or the newest of the VPS copied into a temporary folder ---
on_vps() { ssh -n -o ConnectTimeout=15 -o ServerAliveInterval=15 -- "$PROD_SSH" "$1"; }

if [ -n "$given" ]; then
  # Its date: the unix time in Coolify's name (pg-dump-postgres-<unix time>-<id>.dmp), otherwise the file's own date
  if [[ "$(basename "$given")" =~ ^pg-dump-.*-([0-9]{10})(-[^/]*)?\.dmp$ ]]; then
    time=${BASH_REMATCH[1]}
  else
    time=$(stat -f %m "$given")
  fi
  show_date "Backup file" "$time"
  dump=$given
else
  # One line per file: <time, unix seconds> <size> <path>. Empty files (a failed backup) are skipped. sudo: root's folder
  # Prod's database is `postgres` (Coolify's default): its backups are pg-dump-postgres-<unix time>-<id>.dmp.
  # The pg-dump-all-….gz files ("All databases") are never taken: pg_restore can't read them
  files=$(on_vps "sudo -n find $(printf %q "$PROD_BACKUP_DIR") -type f -name 'pg-dump-postgres-*.dmp' -size +0 -printf '%T@ %s %p\n'") ||
    fail "Can't read the backups on the VPS (PROD_SSH, PROD_BACKUP_DIR in .env.local)"
  if [ -z "$files" ]; then fail "No backup found on the VPS."; fi
  read -r time size file <<<"$(sort -n <<<"$files" | tail -n 1)"
  show_date "Latest prod backup" "${time%.*}"

  tmp=$(mktemp -d) # only readable by this user
  on_vps "sudo -n cat $(printf %q "$file")" >"$tmp/prod.dmp" || fail "The download of the backup failed"
  if [ "$(wc -c <"$tmp/prod.dmp")" -ne "$size" ]; then fail "The download of the backup is incomplete"; fi
  check_format "$tmp/prod.dmp" "The backup on the VPS isn't in PostgreSQL custom format: nothing was imported."
  dump=$tmp/prod.dmp
fi

# --- 2. Restore it next to the dev database: everything or nothing (--single-transaction) ---
# --no-owner --no-acl: skip prod's owner (user postgres) and rights: the copy belongs to the dev user bel_events
printf 'Restoring… '
started=true
in_db dropdb -U bel_events --if-exists --force "$NEW" </dev/null 2>/dev/null || fail "Can't remove the old $NEW"
in_db createdb -U bel_events -T template0 "$NEW" </dev/null || fail "Can't create $NEW"
in_db pg_restore -U bel_events -d "$NEW" --no-owner --no-acl --single-transaction --exit-on-error \
  <"$dump" || fail "The restore failed: damaged backup file, or disk full?"

# --- 3. The migrations prod doesn't have yet ---
echo 'migrating…'
DATABASE_URL="$LOCAL_URL" node scripts/migrate.mjs >/dev/null || fail "The migrations failed"
counts=$(sql -d "$NEW" -c "select (select count(*) from events) || ' events, ' || (select count(*) from users) || ' users'") ||
  fail "The restored database can't be read"

# --- 4. Swap the names, all in one transaction: the dev database is only touched here ---
# PostgreSQL only renames a database nobody uses: close the connections of npm run dev, DBeaver…
trap '' INT TERM HUP # a few seconds without Ctrl+C: never stop in the middle of this
in_db psql -U bel_events -d postgres -X -q -v ON_ERROR_STOP=1 >/dev/null <<SQL || fail "The swap of the databases failed"
SET client_min_messages = warning;
DROP DATABASE IF EXISTS $OLDER WITH (FORCE);
BEGIN;
SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname IN ('$DEV', '$NEW', '$PREVIOUS');
SELECT 'ALTER DATABASE $PREVIOUS RENAME TO $OLDER' WHERE EXISTS (SELECT FROM pg_database WHERE datname = '$PREVIOUS') \gexec
ALTER DATABASE $DEV RENAME TO $PREVIOUS;
ALTER DATABASE $NEW RENAME TO $DEV;
COMMIT;
SQL
swapped=true
in_db dropdb -U bel_events --if-exists --force "$OLDER" </dev/null 2>/dev/null ||
  echo "$OLDER could not be removed: the next db:pull does it." >&2

echo "Done: $counts. Previous database kept as $PREVIOUS."
echo "This copy holds visitors' real data: don't share it. Restart npm run dev."
remind=false
if [ -n "$given" ]; then
  echo "$given holds visitors' real data too: delete it now (and empty the trash)."
fi
