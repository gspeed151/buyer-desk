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

# A test branch left behind by a Remote Control session should not stick: go back to main when nothing is half-edited.
# (The branch itself stays in git. Set BUYERDESK_KEEP_BRANCH=1 to test a branch on the drive.)
BRANCH="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo none)"
if [[ "$BRANCH" == claude/* ]] && [ "${BUYERDESK_KEEP_BRANCH:-}" != "1" ] && [ -z "$(git status --porcelain --untracked-files=no 2>/dev/null)" ]; then
  echo "This copy was left on a test branch ($BRANCH). Switching back to main."
  git checkout --quiet main && BRANCH=main
fi

# Pick up merged updates from GitHub when on main. Never prompts for a password; offline just means "start what is here".
if [ "$BRANCH" = "main" ]; then
  echo "Checking GitHub for updates..."
  if GIT_TERMINAL_PROMPT=0 git -c http.lowSpeedLimit=1000 -c http.lowSpeedTime=15 pull --ff-only --quiet origin main 2>/tmp/buyerdesk-pull.err; then
    echo "Up to date."
  else
    echo "Could not check for updates (offline, or GitHub asked for a login). Starting the version already on the drive."
  fi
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
