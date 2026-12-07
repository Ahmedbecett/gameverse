#!/usr/bin/env bash
# Deploy GameVerse to Vercel production.
# usage:  VERCEL_TOKEN=xxxxx VERCEL_ORG_ID=team_xxx VERCEL_PROJECT_ID=prj_xxx bash tools/deploy-vercel.sh
set -euo pipefail
cd "$(dirname "$0")/.."

: "${VERCEL_TOKEN:?set VERCEL_TOKEN first (https://vercel.com/account/tokens)}"
export VERCEL_ORG_ID="${VERCEL_ORG_ID:-team_YCGVFOkWo0Kktd4rv4UYfwVa}"
export VERCEL_PROJECT_ID="${VERCEL_PROJECT_ID:-prj_7fJN5wSFW3IZmVy8FOK75hS0GuWb}"
SITE_URL="${SITE_URL:-https://gameverse-henna.vercel.app}"

echo "▶ building locally (prebuilt deploy = no surprise build errors in prod)"
npx vercel pull --yes --environment=production --token="$VERCEL_TOKEN"
npx vercel build --prod --token="$VERCEL_TOKEN"

echo "▶ deploying prebuilt output"
npx vercel deploy --prebuilt --prod --yes --token="$VERCEL_TOKEN"

echo "▶ smoke test"
node tools/smoke.mjs "$SITE_URL"
