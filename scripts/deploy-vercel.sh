#!/usr/bin/env bash
# Deploy AnveshAI to Vercel (production) and sync env vars
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

VERCEL="pnpm exec vercel"

if [[ ! -f .env.local ]]; then
  echo "❌ .env.local not found — copy .env.example and fill in values"
  exit 1
fi

if [[ -z "${VERCEL_TOKEN:-}" ]]; then
  if ! $VERCEL whoami >/dev/null 2>&1; then
    echo "❌ Not logged in to Vercel."
    echo "   Run: pnpm exec vercel login"
    exit 1
  fi
fi

# Optional: Railway LiteLLM URL from deploy-litellm.sh (only when explicitly deploying LiteLLM)
if [[ "${DEPLOY_LITELLM:-0}" == "1" ]] && [[ -f .deploy/litellm-url ]]; then
  export LITELLM_BASE_URL="$(cat .deploy/litellm-url)"
fi

# Load .env.local safely (URLs with & break bash `source`)
eval "$(node -e "
  require('dotenv').config({ path: '.env.local' });
  const keys = process.env.ENV_KEYS?.split(',') ?? Object.keys(process.env);
  for (const [k, v] of Object.entries(process.env)) {
    if (v && !k.startsWith('npm_') && k !== 'NODE_ENV') {
      process.stdout.write('export ' + k + '=' + JSON.stringify(v) + '\n');
    }
  }
")"

# LiteLLM is optional — HF + Groq direct keys are enough for chat/embeddings
if [[ -n "${LITELLM_BASE_URL:-}" ]] && [[ "$LITELLM_BASE_URL" == *"localhost"* ]]; then
  echo "⚠️  LITELLM_BASE_URL points to localhost — unsetting for Vercel deploy"
  unset LITELLM_BASE_URL
fi

if [[ -z "${POSTGRES_URL:-}" ]]; then
  echo "❌ POSTGRES_URL is required (Neon/Supabase with pgvector)"
  exit 1
fi

if [[ -z "${AUTH_SECRET:-}" ]]; then
  echo "❌ AUTH_SECRET is required (run: openssl rand -base64 32)"
  exit 1
fi

if [[ -z "${HF_API_KEY:-}" ]] && [[ -z "${GROQ_API_KEY:-}" ]] && [[ -z "${LITELLM_BASE_URL:-}" ]]; then
  echo "❌ Set at least one AI provider: HF_API_KEY, GROQ_API_KEY, or LITELLM_BASE_URL"
  exit 1
fi

echo "☁️  Linking Vercel project (if needed)..."
if [[ ! -d .vercel ]]; then
  $VERCEL link --yes 2>/dev/null || $VERCEL link
fi

echo "☁️  Syncing environment variables to Vercel (production)..."

ENV_KEYS=(
  AUTH_SECRET
  AUTH_URL
  ADMIN_EMAILS
  GOOGLE_CLIENT_ID
  GOOGLE_CLIENT_SECRET
  POSTGRES_URL
  BLOB_READ_WRITE_TOKEN
  REDIS_URL
  INNGEST_EVENT_KEY
  INNGEST_SIGNING_KEY
  GROQ_API_KEY
  HF_API_KEY
  HF_EMBEDDING_MODEL
  OPENROUTER_API_KEY
  GOOGLE_GENERATIVE_AI_API_KEY
  INDEX_NAME
  VECTOR_DIMENSION
  NEXT_PUBLIC_APP_URL
)

# LiteLLM only when Railway proxy is intentionally deployed (pnpm deploy:litellm + DEPLOY_LITELLM=1)
if [[ "${DEPLOY_LITELLM:-0}" == "1" ]] && [[ -n "${LITELLM_BASE_URL:-}" ]]; then
  ENV_KEYS+=(
    LITELLM_BASE_URL
    LITELLM_API_KEY
    LITELLM_DEFAULT_MODEL
    LITELLM_SMALL_MODEL
    LITELLM_EMBEDDING_MODEL
  )
else
  echo "ℹ️  LiteLLM vars skipped (using HF + Groq direct). Set DEPLOY_LITELLM=1 after pnpm deploy:litellm to enable."
fi

push_env() {
  local key=$1
  local val="${!key:-}"
  if [[ -z "$val" ]]; then
    echo "  ⚠️  Skipping $key (empty)"
    return
  fi
  echo "  → $key"
  printf '%s' "$val" | $VERCEL env add "$key" production --force 2>/dev/null || \
    printf '%s' "$val" | $VERCEL env add "$key" production 2>/dev/null || true
}

for key in "${ENV_KEYS[@]}"; do
  push_env "$key"
done

echo ""
echo "🚀 Deploying to Vercel production..."
DEPLOY_OUTPUT=$($VERCEL --prod --yes 2>&1) || true
echo "$DEPLOY_OUTPUT"

# Prefer stable production alias (anveshai-nine.vercel.app), not per-deploy hash URLs
APP_URL="${PRODUCTION_APP_URL:-}"
if [[ -z "$APP_URL" ]]; then
  APP_URL=$(echo "$DEPLOY_OUTPUT" | grep -i 'Aliased' | grep -Eo 'https://[a-zA-Z0-9.-]+\.vercel\.app' | head -1 || true)
fi
if [[ -z "$APP_URL" ]]; then
  APP_URL=$(echo "$DEPLOY_OUTPUT" | grep -Eo 'https://[a-zA-Z0-9.-]+\.vercel\.app' | tail -1 || true)
fi
if [[ -z "$APP_URL" ]]; then
  APP_URL=$($VERCEL inspect --prod 2>/dev/null | grep -Eo 'https://[a-zA-Z0-9.-]+\.vercel\.app' | head -1 || true)
fi

if [[ -n "$APP_URL" ]]; then
  echo ""
  echo "🔗 Production URL: $APP_URL"
  mkdir -p .deploy
  echo "$APP_URL" > .deploy/app-url

  printf '%s' "$APP_URL" | $VERCEL env add AUTH_URL production --force 2>/dev/null || true
  printf '%s' "$APP_URL" | $VERCEL env add NEXT_PUBLIC_APP_URL production --force 2>/dev/null || true

  echo "✅ Set AUTH_URL and NEXT_PUBLIC_APP_URL → $APP_URL"
  echo ""
  echo "🔄 Redeploying with updated auth URLs..."
  $VERCEL --prod --yes
fi

echo ""
echo "════════════════════════════════════════════"
echo "✅ AnveshAI deployed!"
echo "   App: ${APP_URL:-see Vercel dashboard}"
echo ""
echo "Post-deploy checklist:"
echo "  1. Neon: enable pgvector → run locally:"
echo "       FORCE_VECTOR_REINIT=1 pnpm db:init-vector-store"
echo "  2. Inngest: https://app.inngest.com → Apps → Sync"
echo "       URL: \${APP_URL}/api/inngest"
echo "  3. Google OAuth (if used): add BOTH redirect URIs in Google Cloud Console:"
echo "       https://anveshai-nine.vercel.app/api/auth/callback/google"
echo "       http://localhost:3000/api/auth/callback/google"
echo "  4. Test: register, upload file, public chatbot"
echo "════════════════════════════════════════════"
