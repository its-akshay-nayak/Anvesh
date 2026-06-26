/**
 * Generic RAG retrieval scaling — knowledge-base size and env only.
 *
 * No document-type, domain, language, or keyword lists.
 * Quality ranking is delegated to:
 *   1. Embedding similarity (pgvector)
 *   2. Batch LLM rerank — one call scores all candidates against the question
 */

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isNaN(n) || n <= 0 ? fallback : n;
}

/** How many vector candidates to fetch before reranking. */
export function vectorFetchK(sourceCount: number): number {
  const override = envInt('RAG_FETCH_K', 0);
  if (override > 0) return override;
  if (sourceCount <= 2) return 24;
  if (sourceCount <= 10) return 16;
  return 12;
}

/** How many chunks to inject into the LLM context after reranking. */
export function contextChunkLimit(sourceCount: number): number {
  const override = envInt('RAG_CONTEXT_CHUNKS', 0);
  if (override > 0) return override;
  if (sourceCount <= 2) return 8;
  if (sourceCount <= 10) return 6;
  return 5;
}

/** LLM rerank is on by default; set RAG_SKIP_RERANK=1 to disable (faster, lower quality). */
export function isLlmRerankEnabled(): boolean {
  return process.env.RAG_SKIP_RERANK !== '1';
}

export type VectorHit = { id: string; metadata?: Record<string, unknown> };

/** Normalize mastra rerank output ({ result }) vs raw pgvector hits. */
export function normalizeVectorHits(
  items: Array<VectorHit | { result: VectorHit }>,
): VectorHit[] {
  return items.map((item) =>
    'result' in item && item.result ? item.result : (item as VectorHit),
  );
}

export function chunkText(hit: VectorHit): string {
  return String(hit.metadata?.text ?? '');
}
