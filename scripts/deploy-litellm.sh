#!/usr/bin/env bash
# Deploy LiteLLM to Railway (production AI gateway)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

RAILWAY="pnpm exec railway"

if [[ ! -f .env.local ]]; then
  echo "❌ .env.local not found"
  exit 1
fi

if [[ -z "${RAILWAY_TOKEN:-}" ]]; then
  if ! $RAILWAY whoami >/dev/null 2>&1; then
    echo "❌ Not logged in to Railway."
    echo "   Run: pnpm exec railway login"
    echo "   Or set RAILWAY_TOKEN for CI (Railway → Account → Tokens)"
    exit 1
  fi
fi

# Load keys (LiteLLM container needs these)
set -a
# shellcheck disable=SC1091
source .env.local
set +a

for var in GROQ_API_KEY HF_API_KEY LITELLM_API_KEY; do
  if [[ -z "${!var:-}" ]]; then
    echo "❌ Missing $var in .env.local"
    exit 1
  fi
done

echo "🚂 Deploying LiteLLM to Railway..."
cd litellm

# Link or create project
if [[ ! -f .railway/project.json ]]; then
  echo "Creating Railway project (anveshai-litellm)..."
  $RAILWAY init --name anveshai-litellm 2>/dev/null || $RAILWAY link
fi

# Deploy first — this creates the service from the Dockerfile.
# Railway requires a service to exist before variables can be set.
echo "🚀 Deploying (first pass — creates service)..."
$RAILWAY up --detach

echo "⏳ Waiting for service to initialise..."
sleep 8

# Now set environment variables on the newly created service
echo "📦 Setting Railway environment variables..."
$RAILWAY variables --set "GROQ_API_KEY=${GROQ_API_KEY}" 2>/dev/null || \
  $RAILWAY variables set "GROQ_API_KEY=${GROQ_API_KEY}" 2>/dev/null || true
$RAILWAY variables --set "HF_API_KEY=${HF_API_KEY}" 2>/dev/null || \
  $RAILWAY variables set "HF_API_KEY=${HF_API_KEY}" 2>/dev/null || true
$RAILWAY variables --set "LITELLM_API_KEY=${LITELLM_API_KEY}" 2>/dev/null || \
  $RAILWAY variables set "LITELLM_API_KEY=${LITELLM_API_KEY}" 2>/dev/null || true
if [[ -n "${GOOGLE_GENERATIVE_AI_API_KEY:-}" ]]; then
  $RAILWAY variables --set "GOOGLE_GENERATIVE_AI_API_KEY=${GOOGLE_GENERATIVE_AI_API_KEY}" 2>/dev/null || \
    $RAILWAY variables set "GOOGLE_GENERATIVE_AI_API_KEY=${GOOGLE_GENERATIVE_AI_API_KEY}" 2>/dev/null || true
fi

# Redeploy so the container picks up the new env vars
echo "🔄 Redeploying with environment variables..."
$RAILWAY up --detach

echo ""
echo "⏳ Waiting for deployment to complete (~60s)..."
sleep 30

# Try to get or create a public domain
DOMAIN=$($RAILWAY domain 2>/dev/null | grep -Eo '[a-zA-Z0-9.-]+\.up\.railway\.app' | tail -1 || true)
if [[ -z "$DOMAIN" ]]; then
  DOMAIN=$($RAILWAY domain 2>/dev/null | grep -Eo 'https?://[^ ]+' | tail -1 | sed 's|https\?://||' | sed 's|/||g' || true)
fi

# If no domain yet, try generating one
if [[ -z "$DOMAIN" ]]; then
  echo "Generating public domain..."
  GEN_OUT=$($RAILWAY domain 2>&1 || true)
  DOMAIN=$(echo "$GEN_OUT" | grep -Eo '[a-zA-Z0-9.-]+\.up\.railway\.app' | tail -1 || true)
fi

if [[ -z "$DOMAIN" ]]; then
  echo ""
  echo "✅ Deploy triggered. Get your public URL with:"
  echo "   cd litellm && pnpm exec railway domain"
  echo ""
  echo "Then update .env.local and Vercel:"
  echo "   LITELLM_BASE_URL=https://YOUR-DOMAIN.up.railway.app/v1"
  echo ""
  echo "Then run: pnpm run deploy:vercel"
  exit 0
fi

LITELLM_URL="https://${DOMAIN}/v1"
echo ""
echo "✅ LiteLLM live at: ${LITELLM_URL}"

mkdir -p "$ROOT/.deploy"
echo "$LITELLM_URL" > "$ROOT/.deploy/litellm-url"

cd "$ROOT"
update_env() {
  local key=$1 val=$2 file=$3
  if grep -q "^${key}=" "$file"; then
    if [[ "$(uname)" == "Darwin" ]]; then
      sed -i '' "s|^${key}=.*|${key}=${val}|" "$file"
    else
      sed -i "s|^${key}=.*|${key}=${val}|" "$file"
    fi
  else
    echo "${key}=${val}" >> "$file"
  fi
}

update_env "LITELLM_BASE_URL" "$LITELLM_URL" ".env.local"
echo "✅ Updated .env.local → LITELLM_BASE_URL=${LITELLM_URL}"
echo ""
echo "Next: pnpm run deploy:vercel"
