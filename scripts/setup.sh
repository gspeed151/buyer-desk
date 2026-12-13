#!/bin/bash
# One-time (and after updates) setup on an Apple Silicon Mac. Nothing is installed outside this folder.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
NODE_VERSION="v24.23.0"
RUNTIME="$ROOT/runtime"
NODE_DIR="$RUNTIME/node"

if [ "$(uname -s)" != "Darwin" ] || [ "$(uname -m)" != "arm64" ]; then
  echo "Buyer Desk's drive copy is set up for Macs with Apple chips (M1 and newer)."
  echo "This computer is $(uname -s) $(uname -m). Ask Forge to add support for it."
  exit 1
fi

mkdir -p "$RUNTIME"
if [ ! -x "$NODE_DIR/bin/node" ] || [ "$("$NODE_DIR/bin/node" -v)" != "$NODE_VERSION" ]; then
  echo "Getting a portable copy of Node $NODE_VERSION (about 50 MB, one time only)..."
  TARBALL="node-$NODE_VERSION-darwin-arm64.tar.gz"
  curl -fL --progress-bar "https://nodejs.org/dist/$NODE_VERSION/$TARBALL" -o "$RUNTIME/$TARBALL"
  curl -fsSL "https://nodejs.org/dist/$NODE_VERSION/SHASUMS256.txt" -o "$RUNTIME/SHASUMS256.txt"
  (cd "$RUNTIME" && grep " $TARBALL\$" SHASUMS256.txt | shasum -a 256 -c -)
  rm -rf "$NODE_DIR" && mkdir -p "$NODE_DIR"
  tar -xzf "$RUNTIME/$TARBALL" -C "$NODE_DIR" --strip-components=1
  rm -f "$RUNTIME/$TARBALL" "$RUNTIME/SHASUMS256.txt"
fi

export PATH="$NODE_DIR/bin:$PATH"
export COREPACK_HOME="$RUNTIME/corepack"
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0
# package.json scripts call bare `pnpm`, so put a pnpm shim next to the portable node (inside runtime/, nothing system-wide).
corepack enable --install-directory "$NODE_DIR/bin" pnpm
PNPM="corepack pnpm"
cd "$ROOT"

echo "Installing app parts..."
$PNPM install --frozen-lockfile

if [ ! -f "$ROOT/data/buyerdesk.db" ]; then
  echo "First run: building the database with the Nissan catalog and practice data..."
  $PNPM db:reset
else
  echo "Updating the database tables (your data stays)..."
  $PNPM db:migrate
fi

echo "Building the app..."
$PNPM build
git -C "$ROOT" rev-parse HEAD > "$RUNTIME/built-rev" 2>/dev/null || date > "$RUNTIME/built-rev"
echo "Setup done."
