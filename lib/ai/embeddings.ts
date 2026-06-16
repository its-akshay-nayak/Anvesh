/**
 * lib/ai/embeddings.ts
 *
 * Embedding model resolution. Priority order:
 *
 *  1. LiteLLM proxy   (LITELLM_BASE_URL)
 *  2. HuggingFace     (HF_API_KEY)         — Qwen3 / EmbeddingGemma / BGE
 *  3. Jina AI         (JINA_API_KEY)       — 1M tokens/month free
 *  4. OpenAI          (OPENAI_API_KEY)     — paid fallback
 *
 * ── Best open-source embedding models (all free via HF Inference API) ──────
 *
 *  Model                         │ Params │ Native dim │ MRL range  │ Context
 *  ──────────────────────────────┼────────┼────────────┼────────────┼────────
 *  Qwen/Qwen3-Embedding-0.6B     │  596M  │   1024     │  32–1024   │  32K
 *  google/embeddinggemma-300m    │  303M  │    768     │ 128–768    │   2K
 *  BAAI/bge-base-en-v1.5         │  109M  │    768     │  768 only  │ 512 tok
 *  BAAI/bge-m3                   │  570M  │   1024     │ 1024 only  │   8K
 *
 *  VECTOR_DIMENSION must match the model you choose. Default: 1024 (Qwen3).
 *
 * ── MRL (Matryoshka Representation Learning) ────────────────────────────────
 *  Qwen3 and EmbeddingGemma both support MRL — you can reduce VECTOR_DIMENSION
 *  to save storage (e.g. 256) with only a tiny quality drop. Re-init the index
 *  after changing: pnpm db:init-vector-store
 */

import { createOpenAI, openai } from '@ai-sdk/openai';
import type { EmbeddingModel } from 'ai';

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

/**
 * Returns the active embedding model based on configured environment variables.
 *
 * MRL is optional — only activated when VECTOR_DIMENSION is explicitly set
 * to a value smaller than the model's native output dimension.
 *
 * Set HF_EMBEDDING_MODEL to choose which HuggingFace model to use:
 *   Qwen/Qwen3-Embedding-0.6B    → native 1024-dim  (recommended, default)
 *   google/embeddinggemma-300m   → native  768-dim
 *   BAAI/bge-base-en-v1.5        → native  768-dim  (English only)
 *   BAAI/bge-m3                  → native 1024-dim  (multilingual)
 */
export function getEmbeddingModel(): EmbeddingModel<string> {
  // Only pass dimensions to the model when explicitly configured — this
  // enables MRL truncation. When unset, the model's native dimensions are used.
  const mrlDim = getVectorDimension();
  const dimOptions = mrlDim ? { dimensions: mrlDim } : {};

  // ── 1. LiteLLM proxy ──────────────────────────────────────────────────────
  if (process.env.LITELLM_BASE_URL) {
    const client = createOpenAI({
      baseURL: process.env.LITELLM_BASE_URL,
      apiKey: process.env.LITELLM_API_KEY ?? 'no-key',
    });
    const model =
      process.env.LITELLM_EMBEDDING_MODEL ?? 'huggingface/Qwen/Qwen3-Embedding-0.6B';
    return client.embedding(model, dimOptions);
  }

  // ── 2. HuggingFace Inference API ──────────────────────────────────────────
  if (process.env.HF_API_KEY) {
    const hf = createOpenAI({
      baseURL: 'https://api-inference.huggingface.co/v1',
      apiKey: process.env.HF_API_KEY,
    });
    const model = process.env.HF_EMBEDDING_MODEL ?? 'Qwen/Qwen3-Embedding-0.6B';
    return hf.embedding(model, dimOptions);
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
      '  HF_API_KEY=hf_xxx          → Qwen3-Embedding-0.6B (free, best)\n' +
      '  LITELLM_BASE_URL=https://… → Self-hosted LiteLLM proxy (truly free)\n' +
      '  JINA_API_KEY=jina_xxx      → Jina AI (1M tokens/month free)\n' +
      '  OPENAI_API_KEY=sk-xxx      → OpenAI (paid)',
  );
}
