#!/usr/bin/env bash
# Start the LiteLLM proxy locally (requires Docker)
set -euo pipefail

cd "$(dirname "$0")/.."

if ! command -v docker >/dev/null 2>&1; then
  echo "❌ Docker is required. Install Docker Desktop: https://docker.com/products/docker-desktop"
  exit 1
fi

if [[ ! -f .env.local ]]; then
  echo "❌ .env.local not found. Copy .env.example and fill in your API keys."
  exit 1
fi

# shellcheck disable=SC1091
source .env.local 2>/dev/null || true

missing=()
[[ -z "${GROQ_API_KEY:-}" ]] && missing+=("GROQ_API_KEY")
[[ -z "${HF_API_KEY:-}" ]] && missing+=("HF_API_KEY")
[[ -z "${LITELLM_API_KEY:-}" ]] && missing+=("LITELLM_API_KEY")

if [[ ${#missing[@]} -gt 0 ]]; then
  echo "❌ Missing in .env.local: ${missing[*]}"
  echo "   Get Groq key: https://console.groq.com"
  echo "   Get HF key:   https://huggingface.co/settings/tokens"
  exit 1
fi

echo "🚀 Starting LiteLLM on http://localhost:4000/v1"
echo "   Master key: LITELLM_API_KEY from .env.local"
docker compose -f docker-compose.litellm.yml up --build
