#!/usr/bin/env bash
# Deploy GameVerse to Vercel production.
# Usage: VERCEL_TOKEN=xxxxx bash tools/deploy-vercel.sh
set -euo pipefail
cd "$(dirname "$0")/.."

: "${VERCEL_TOKEN:?set VERCEL_TOKEN first (https://vercel.com/account/tokens)}"
export VERCEL_ORG_ID="${VERCEL_ORG_ID:-team_YCGVFOkWo0Kktd4rv4UYfwVa}"
export VERCEL_PROJECT_ID="${VERCEL_PROJECT_ID:-prj_7fJN5wSFW3IZmVy8FOK75hS0GuWb}"
SITE_URL="${SITE_URL:-https://gameverse.dpdns.org}"

echo "▶ Building production bundle locally"
npx vercel pull --yes --environment=production --token="$VERCEL_TOKEN"
npx vercel build --prod --token="$VERCEL_TOKEN"

echo "▶ Deploying prebuilt output"
npx vercel deploy --prebuilt --prod --yes --token="$VERCEL_TOKEN"

echo "▶ Running smoke checks against $SITE_URL"
node tools/smoke.mjs "$SITE_URL"
