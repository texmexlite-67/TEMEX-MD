#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# TEXMEX-MD — Preview resume helper
#
# The workspace snapshot deliberately EXCLUDES node_modules, and the sandbox
# can be recycled between turns (new E2B_SANDBOX_ID). That means after a
# resume you typically need to: reinstall deps, kill any orphaned server that
# survived with a stale network stack, then boot fresh on 0.0.0.0.
#
# Usage:  bash scripts/dev-resume.sh
# ─────────────────────────────────────────────────────────────────────────────
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1

PORT="${PORT:-20241}"
say() { printf '\033[36m[resume]\033[0m %s\n' "$1"; }
ok()  { printf '\033[32m  ✓\033[0m %s\n' "$1"; }
bad() { printf '\033[31m  ✗\033[0m %s\n' "$1"; }

say "1/5  Inspecting current state"
if ps -eo cmd | grep -qE "node index\.js"; then
  say "     server already running — stopping it (stale network after sandbox recycle)"
  pkill -f "node index.js" 2>/dev/null
  pkill -f "npm start" 2>/dev/null
  sleep 2
  ok "old process stopped"
else
  ok "no running server"
fi

# ── Dependencies (excluded from snapshots) ───────────────────────────────────
say "2/5  Checking dependencies"
if [ -d node_modules ] && node -e "import('@whiskeysockets/baileys').then(()=>process.exit(0)).catch(()=>process.exit(1))" 2>/dev/null; then
  ok "node_modules intact ($(ls node_modules | wc -l) entries)"
else
  bad "node_modules missing or incomplete — running npm ci"
  if [ -f package-lock.json ]; then
    npm ci --no-audit --no-fund || { bad "npm ci failed"; exit 1; }
  else
    npm install --no-audit --no-fund || { bad "npm install failed"; exit 1; }
  fi
  ok "dependencies restored"
fi

# ── Port hygiene ─────────────────────────────────────────────────────────────
say "3/5  Checking port ${PORT}"
if ss -ltn 2>/dev/null | grep -q ":${PORT} "; then
  bad "port ${PORT} still held — killing holder"
  if command -v fuser >/dev/null 2>&1; then fuser -k "${PORT}/tcp" 2>/dev/null; fi
  sleep 2
fi
ss -ltn 2>/dev/null | grep -q ":${PORT} " && bad "port ${PORT} still busy" || ok "port ${PORT} free"

# ── Boot ─────────────────────────────────────────────────────────────────────
say "4/5  Starting server on 0.0.0.0:${PORT}"
echo "     (run this script under the process manager, or in the foreground:)"
echo
exec npm start
