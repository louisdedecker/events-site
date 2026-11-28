#!/bin/sh
# Download the scraped json files from the VPS into ./data/shared
# (gitignored, see task 00002 step 5).
#
# Run it on your Mac, from anywhere:   ./download-shared.sh
# Override the host if needed:         VPS_HOST=ubuntu@1.2.3.4 ./download-shared.sh
#
# rsync only copies new/changed files. Add --delete to the rsync line if files
# removed on the VPS should also be removed locally.

set -e

VPS_HOST="${VPS_HOST:-ubuntu@<vps-host>}"
REMOTE_DIR="/opt/data/shared/"

# folder of this script = project root, so it works whatever the current dir is
PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
LOCAL_DIR="$PROJECT_DIR/data/shared/"

mkdir -p "$LOCAL_DIR"

echo "Downloading $VPS_HOST:$REMOTE_DIR -> $LOCAL_DIR"
rsync -avz --progress "$VPS_HOST:$REMOTE_DIR" "$LOCAL_DIR"
