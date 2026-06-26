#!/usr/bin/env bash
# Full production deploy: Railway (LiteLLM) → Vercel (App)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "╔══════════════════════════════════════════════╗"
echo "║  AnveshAI — Production Deploy                ║"
echo "║  Railway (LiteLLM) + Vercel (App)            ║"
echo "╚══════════════════════════════════════════════╝"
echo ""

bash scripts/deploy-litellm.sh
echo ""
bash scripts/deploy-vercel.sh
echo ""
echo "Run: pnpm run deploy:all  (or step by step: pnpm run deploy:litellm && pnpm run deploy:vercel)"
