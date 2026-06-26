/**
 * lib/ai/embeddings.ts
 *
 * Embedding model resolution. Priority order:
 *
 *  1. LiteLLM proxy   (LITELLM_BASE_URL)
 *  2. HuggingFace     (HF_API_KEY)         — BGE / GTE via router.huggingface.co
 *  3. Jina AI         (JINA_API_KEY)       — 1M tokens/month free
 *  4. OpenAI          (OPENAI_API_KEY)     — paid fallback
 *
 * ── Free HF router models (router.huggingface.co/hf-inference) ───────────
 *
 *  Model                         │ Params │ Native dim │ Context
 *  ──────────────────────────────┼────────┼────────────┼────────
 *  BAAI/bge-m3                     │  570M  │   1024     │   8K   ← default
 *  BAAI/bge-base-en-v1.5           │  109M  │    768     │ 512 tok
 *  thenlper/gte-large              │  335M  │   1024     │ 512 tok
 *
 *  Qwen3-Embedding requires self-hosted TEI or LiteLLM — not on free router.
 *  VECTOR_DIMENSION must match the model you choose. Default: 1024 (bge-m3).
 *
 * ── MRL (Matryoshka Representation Learning) ────────────────────────────────
 *  Qwen3 and EmbeddingGemma both support MRL — you can reduce VECTOR_DIMENSION
 *  to save storage (e.g. 256) with only a tiny quality drop. Re-init the index
 *  after changing: pnpm db:init-vector-store
 */

import { createOpenAI, openai } from '@ai-sdk/openai';
import type { EmbeddingModel } from 'ai';
import {
  createHuggingFaceEmbeddingModel,
  HF_DEFAULT_EMBEDDING_MODEL,
} from './huggingface';
import { isLiteLLMConfigured, getLiteLLMBaseURL, getLiteLLMApiKey } from './litellm';

/**
 * Returns the configured vector dimension, or undefined if not explicitly set.
 *
 * When undefined the embedding model uses its full native dimensions:
 *   Qwen/Qwen3-Embedding-0.6B   → 1024
 *   google/embeddinggemma-300m  → 768
 *   BAAI/bge-base-en-v1.5       → 768
 *   BAAI/bge-m3                 → 1024
 *
 * Set VECTOR_DIMENSION to a smaller value to enable MRL truncation:
 *   e.g. VECTOR_DIMENSION=256 → smaller vectors, ~95% quality, faster search
 *
 * ⚠️  Changing this after indexing requires re-running pnpm db:init-vector-store
 */
export function getVectorDimension(): number | undefined {
  const raw = process.env.VECTOR_DIMENSION;
  if (!raw) return undefined;
  const n = Number.parseInt(raw, 10);
  return Number.isNaN(n) ? undefined : n;
}

const NATIVE_EMBEDDING_DIMENSIONS: Record<string, number> = {
  'BAAI/bge-m3': 1024,
  'BAAI/bge-base-en-v1.5': 768,
  'BAAI/bge-small-en-v1.5': 384,
  'thenlper/gte-large': 1024,
  'Qwen/Qwen3-Embedding-0.6B': 1024,
  'google/embeddinggemma-300m': 768,
  'jina-embeddings-v3': 1024,
  'text-embedding-3-small': 1536,
};

/** Native output dimension for the configured embedding model (before MRL truncation). */
export function getNativeEmbeddingDimension(): number {
  if (isLiteLLMConfigured()) {
    const model =
      process.env.LITELLM_EMBEDDING_MODEL ?? 'Qwen/Qwen3-Embedding-0.6B';
    return NATIVE_EMBEDDING_DIMENSIONS[model] ?? 1024;
  }
  if (process.env.HF_API_KEY) {
    const model =
      process.env.HF_EMBEDDING_MODEL ?? HF_DEFAULT_EMBEDDING_MODEL;
    return NATIVE_EMBEDDING_DIMENSIONS[model] ?? 1024;
  }
  if (process.env.JINA_API_KEY) return 1024;
  if (process.env.OPENAI_API_KEY) return 1536;
  return 1024;
}

/** Dimension stored in pgvector — matches embedMany output length. */
export function getEffectiveVectorDimension(): number {
  return getVectorDimension() ?? getNativeEmbeddingDimension();
}

/**
 * Returns the active embedding model based on configured environment variables.
 *
 * MRL is optional — only activated when VECTOR_DIMENSION is explicitly set
 * to a value smaller than the model's native output dimension.
 *
 * Set HF_EMBEDDING_MODEL to choose which HuggingFace router model to use:
 *   BAAI/bge-m3                  → native 1024-dim  (recommended, default)
 *   BAAI/bge-base-en-v1.5        → native  768-dim  (English only)
 *   thenlper/gte-large           → native 1024-dim
 */

export function getEmbeddingModel(): EmbeddingModel<string> {
  const mrlDim = getVectorDimension();
  const dimOptions = mrlDim ? { dimensions: mrlDim } : {};

  // ── 1. LiteLLM proxy ──────────────────────────────────────────────────────
  if (isLiteLLMConfigured()) {
    const client = createOpenAI({
      baseURL: getLiteLLMBaseURL(),
      apiKey: getLiteLLMApiKey(),
    });
    const model =
      process.env.LITELLM_EMBEDDING_MODEL ?? 'Qwen/Qwen3-Embedding-0.6B';
    return client.embedding(model, dimOptions);
  }

  // ── 2. HuggingFace Inference router (feature-extraction) ────────────────
  if (process.env.HF_API_KEY) {
    const model =
      process.env.HF_EMBEDDING_MODEL ?? HF_DEFAULT_EMBEDDING_MODEL;
    return createHuggingFaceEmbeddingModel(model, dimOptions);
  }

  // ── 3. Jina AI ────────────────────────────────────────────────────────────
  if (process.env.JINA_API_KEY) {
    const jina = createOpenAI({
      baseURL: 'https://api.jina.ai/v1',
      apiKey: process.env.JINA_API_KEY,
    });
    return jina.embedding('jina-embeddings-v3', dimOptions);
  }

  // ── 4. OpenAI ─────────────────────────────────────────────────────────────
  if (process.env.OPENAI_API_KEY) {
    return openai.embedding('text-embedding-3-small', dimOptions);
  }

  throw new Error(
    '[EduAI] No embedding provider configured. Set one of:\n' +
      '  HF_API_KEY=hf_xxx          → BAAI/bge-m3 via HF router (free)\n' +
      '  LITELLM_BASE_URL=https://… → Self-hosted LiteLLM proxy (truly free)\n' +
      '  JINA_API_KEY=jina_xxx      → Jina AI (1M tokens/month free)\n' +
      '  OPENAI_API_KEY=sk-xxx      → OpenAI (paid)',
  );
}
