import { getEmbeddingModel } from '@/lib/ai/embeddings';
import { embedQuery } from '@/lib/ai/embed-query';

export async function runEmbeddingWarmup(): Promise<{ ok: boolean }> {
  try {
    const model = getEmbeddingModel();
    await embedQuery('warmup', model, {
      timeoutMs: Number.parseInt(process.env.RAG_EMBED_TIMEOUT_MS ?? '45000', 10),
      retries: Number.parseInt(process.env.RAG_EMBED_RETRIES ?? '2', 10),
      skipCache: true,
    });
    console.log('[warmup] Embedding provider ready');
    return { ok: true };
  } catch (err) {
    console.warn('[warmup] Embedding warmup failed:', err);
    return { ok: false };
  }
}
