#!/bin/bash
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
RUNTIME="$ROOT/runtime"
export PATH="$RUNTIME/node/bin:$PATH"
export COREPACK_HOME="$RUNTIME/corepack"
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0
export BUYERDESK_DB_PATH="$ROOT/data/buyerdesk.db"
cd "$ROOT"

if [ -f "$RUNTIME/server.pid" ]; then
  PID="$(cat "$RUNTIME/server.pid")"
  if kill -0 "$PID" 2>/dev/null; then
    echo "Stopping Buyer Desk..."
    kill "$PID"
    for i in $(seq 1 20); do kill -0 "$PID" 2>/dev/null || break; sleep 0.25; done
  fi
  rm -f "$RUNTIME/server.pid"
fi

if [ -f "$ROOT/data/buyerdesk.db" ]; then
  echo "Saving a backup..."
  corepack pnpm --silent backup "stop"
fi
echo ""
echo "Buyer Desk is stopped. It is now safe to eject AI_DRIVE."
