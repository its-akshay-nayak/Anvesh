#!/usr/bin/env bash
# One-shot: set env vars on existing Railway service + redeploy
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

RAILWAY="pnpm exec railway"

set -a
source .env.local
set +a

cd litellm

echo "📦 Setting Railway environment variables..."
$RAILWAY variables --set "GROQ_API_KEY=${GROQ_API_KEY}"
$RAILWAY variables --set "HF_API_KEY=${HF_API_KEY}"
$RAILWAY variables --set "LITELLM_API_KEY=${LITELLM_API_KEY}"
if [[ -n "${GOOGLE_GENERATIVE_AI_API_KEY:-}" ]]; then
  $RAILWAY variables --set "GOOGLE_GENERATIVE_AI_API_KEY=${GOOGLE_GENERATIVE_AI_API_KEY}"
fi
echo "✅ Variables set."

echo "🚀 Redeploying..."
$RAILWAY up --detach

echo ""
echo "⏳ Wait ~90s for the container to start, then test:"
echo "   curl https://anveshai-litellm-production.up.railway.app/health/liveliness"
echo ""
echo "Once healthy, re-enable in .env.local:"
echo "   LITELLM_BASE_URL=https://anveshai-litellm-production.up.railway.app/v1"
