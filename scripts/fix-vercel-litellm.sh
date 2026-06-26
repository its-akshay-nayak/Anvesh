#!/usr/bin/env bash
# Remove dead LiteLLM proxy from Vercel production (HF + Groq direct).
set -euo pipefail
cd "$(dirname "$0")/.."

VERCEL="pnpm exec vercel"

echo "Removing LiteLLM vars from Vercel production..."
for key in LITELLM_BASE_URL LITELLM_API_KEY LITELLM_DEFAULT_MODEL LITELLM_SMALL_MODEL LITELLM_EMBEDDING_MODEL; do
  echo "y" | $VERCEL env rm "$key" production 2>/dev/null || echo "  (skip $key — not set)"
done

echo "Ensuring LiteLLM stays disabled..."
printf '1' | $VERCEL env add LITELLM_DISABLED production --force 2>/dev/null || true

echo ""
echo "Redeploying..."
$VERCEL --prod --yes

echo "✅ Done — chat uses GROQ_API_KEY + HF_API_KEY directly."
