#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# TEXMEX-MD — deploy the dashboard to Vercel
# ─────────────────────────────────────────────────────────────────────────────
# The bot runs on your own server; this publishes the *dashboard* (public/ +
# vercel.json) so you get https://texmex-md.vercel.app.
#
# Once deployed, open it once with your bot's address attached:
#     https://texmex-md.vercel.app/?api=https://your-bot-host
# The page remembers it, so later visits just work.
#
# Usage:
#   ./scripts/deploy-vercel.sh                 # interactive
#   ./scripts/deploy-vercel.sh --prod          # straight to production
#
# Requires: a Vercel account. Either `npm i -g vercel` or npx will be used.
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

cd "$(dirname "$0")/.."

BLUE='\033[0;34m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; RED='\033[0;31m'; NC='\033[0m'
say()  { printf "${BLUE}▸${NC} %s\n" "$1"; }
ok()   { printf "${GREEN}✓${NC} %s\n" "$1"; }
warn() { printf "${YELLOW}!${NC} %s\n" "$1"; }
die()  { printf "${RED}✗${NC} %s\n" "$1"; exit 1; }

# ── 1. sanity ────────────────────────────────────────────────────────────────
[ -f vercel.json ] || die "vercel.json is missing."
[ -f public/index.html ] || die "public/index.html is missing."
ok "Found vercel.json and public/index.html"

# ── 2. pre-flight assertions ─────────────────────────────────────────────────
say "Checking the dashboard is deploy-ready…"

if grep -q 'fetch(.\/api' public/index.html 2>/dev/null; then
  die "public/index.html still has raw relative ./api fetches — they must go through apiUrl()."
fi
ok "All API calls route through apiUrl()"

if ! grep -q 'texmex-api-base' public/index.html; then
  die "The API base resolver is missing from public/index.html."
fi
ok "API base resolver present"

if grep -qiE 'Port[[:space:]]*[0-9]+.*health|:20241' public/index.html 2>/dev/null; then
  warn "The dashboard still mentions the internal port. Harmless, but check the bio copy."
fi

# ── 3. make sure assets exist ────────────────────────────────────────────────
[ -f public/vercel-health.html ] || warn "public/vercel-health.html missing — /health will 404 on Vercel."

# ── 4. deploy ────────────────────────────────────────────────────────────────
if command -v vercel >/dev/null 2>&1; then
  VERCEL="vercel"
else
  warn "The vercel CLI is not installed globally; using npx (one-time download)."
  VERCEL="npx --yes vercel@latest"
fi

say "Deploying… (log in if prompted)"
if [ "${1:-}" = "--prod" ]; then
  $VERCEL --prod --yes
else
  $VERCEL --yes
fi

echo
ok "Deployed."
cat <<'EOF'

  Next step — connect the hosted dashboard to your bot:

      https://texmex-md.vercel.app/?api=https://your-bot-host

  Replace your-bot-host with wherever the bot actually runs, e.g.

      ?api=https://abc123.e2b.app
      ?api=https://your-tunnel.trycloudflare.com
      ?api=https://texmex-md.koyeb.app

  Open that URL once — the dashboard stores it and shows a green
  "Connected" banner. Everything after that behaves normally.

EOF
