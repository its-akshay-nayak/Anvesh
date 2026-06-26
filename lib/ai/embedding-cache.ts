/**
 * In-memory cache for query embeddings (per serverless instance).
 * Speeds up follow-up questions and repeated queries in the same session.
 */

const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_ENTRIES = 128;

const cache = new Map<string, { embedding: number[]; expiresAt: number }>();

function cacheKey(modelId: string, query: string): string {
  return `${modelId}:${query.trim().toLowerCase()}`;
}

export function getCachedEmbedding(
  modelId: string,
  query: string,
): number[] | undefined {
  const key = cacheKey(modelId, query);
  const hit = cache.get(key);
  if (!hit) return undefined;
  if (Date.now() > hit.expiresAt) {
    cache.delete(key);
    return undefined;
  }
  return hit.embedding;
}

export function setCachedEmbedding(
  modelId: string,
  query: string,
  embedding: number[],
): void {
  if (cache.size >= MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(cacheKey(modelId, query), {
    embedding,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}
