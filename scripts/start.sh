#!/bin/bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
RUNTIME="$ROOT/runtime"
URL="http://127.0.0.1:3000"
cd "$ROOT"

if curl -fs -o /dev/null "$URL"; then
  echo "Buyer Desk is already running."
  open "$URL"; exit 0
fi

CURRENT_REV="$(git rev-parse HEAD 2>/dev/null || echo none)"
if [ ! -x "$RUNTIME/node/bin/node" ] || [ ! -d "$ROOT/apps/web/.next" ] || [ "$(cat "$RUNTIME/built-rev" 2>/dev/null)" != "$CURRENT_REV" ]; then
  "$ROOT/scripts/setup.sh"
fi

export PATH="$RUNTIME/node/bin:$PATH"
export COREPACK_HOME="$RUNTIME/corepack"
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0
export NEXT_TELEMETRY_DISABLED=1
export BUYERDESK_DB_PATH="$ROOT/data/buyerdesk.db"

# Daily backup: once per calendar day, at start
TODAY="$(date +%Y-%m-%d)"
if [ "$(cat "$RUNTIME/last-backup-day" 2>/dev/null)" != "$TODAY" ]; then
  corepack pnpm --silent backup "daily" && echo "$TODAY" > "$RUNTIME/last-backup-day" || echo "Backup skipped (see message above)."
fi

echo "Starting Buyer Desk..."
cd "$ROOT/apps/web"
nohup "$RUNTIME/node/bin/node" "$ROOT/apps/web/node_modules/next/dist/bin/next" start -H 127.0.0.1 -p 3000 > "$RUNTIME/server.log" 2>&1 &
echo $! > "$RUNTIME/server.pid"

for i in $(seq 1 40); do
  if curl -fs -o /dev/null "$URL"; then open "$URL"; echo "Buyer Desk is running at $URL"; exit 0; fi
  sleep 0.5
done
echo "Buyer Desk did not start. The log is at $RUNTIME/server.log"
exit 1
