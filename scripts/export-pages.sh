#!/usr/bin/env bash
# Builds the GitHub Pages snapshot into ./out from a fresh copy of the seed content.
set -euo pipefail
BASE="${PAGES_BASE:-/NadiensWebsite}"
export NEXT_BASE_PATH="$BASE" NEXT_PUBLIC_STATIC_EXPORT=1
export SITE_URL="${PAGES_URL:-https://rayan-debug.github.io$BASE}"
export DATA_DIR="${PAGES_DATA_DIR:-./.static-data}"
export NEXT_DIST_DIR=.next
rm -rf "$DATA_DIR" .static-server.log
npx next build
if curl -s -o /dev/null localhost:3100; then echo "Port 3100 is busy — stop that server first." >&2; exit 1; fi
setsid node node_modules/next/dist/bin/next start -p 3100 > .static-server.log 2>&1 &
SERVER=$!
trap 'kill -- -$SERVER 2>/dev/null || kill $SERVER 2>/dev/null || true' EXIT
for i in $(seq 1 120); do grep -q seeding_finished .static-server.log 2>/dev/null && break; sleep 2; done
grep -q seeding_finished .static-server.log || { echo "Server did not finish seeding; see .static-server.log" >&2; exit 1; }
node scripts/export-static.mjs http://localhost:3100 "$BASE" out
