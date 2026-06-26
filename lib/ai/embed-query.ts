/**
 * Query embedding with cache, abort, and retry.
 * HF bge-m3 on the free router often needs 14–20s on cold/warm starts.
 */

import { embed, type EmbeddingModel } from 'ai';
import { getCachedEmbedding, setCachedEmbedding } from './embedding-cache';

const DEFAULT_TIMEOUT_MS = Number.parseInt(
  process.env.RAG_EMBED_TIMEOUT_MS ?? '45000',
  10,
);
const MAX_RETRIES = Number.parseInt(process.env.RAG_EMBED_RETRIES ?? '2', 10);

let warmInFlight: Promise<void> | null = null;
let embedQueue: Promise<unknown> = Promise.resolve();

function withEmbedLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = embedQueue.then(fn, fn);
  embedQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

/** Fire-and-forget warmup — runs after any in-flight embed completes. */
export function scheduleEmbeddingWarmup(model: EmbeddingModel<string>): void {
  if (warmInFlight) return;
  warmInFlight = embedQueue
    .then(() =>
      embedQuery('warmup', model, {
        timeoutMs: DEFAULT_TIMEOUT_MS + 10_000,
        retries: 0,
        skipCache: true,
      }),
    )
    .then(() => undefined)
    .catch(() => undefined)
    .finally(() => {
      warmInFlight = null;
    });
}

export async function embedQuery(
  query: string,
  model: EmbeddingModel<string>,
  options: {
    timeoutMs?: number;
    retries?: number;
    skipCache?: boolean;
  } = {},
): Promise<number[]> {
  const modelId =
    'modelId' in model ? String(model.modelId) : 'default';
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const retries = options.retries ?? MAX_RETRIES;

  if (!options.skipCache) {
    const cached = getCachedEmbedding(modelId, query);
    if (cached) return cached;
  }

  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const { embedding } = await withEmbedLock(() =>
        embed({
          value: query,
          model,
          abortSignal: controller.signal,
        }),
      );
      setCachedEmbedding(modelId, query, embedding);
      return embedding;
    } catch (err) {
      lastError = err;
      const aborted =
        controller.signal.aborted ||
        (err instanceof Error &&
          (err.name === 'AbortError' || /aborted|timeout/i.test(err.message)));

      if (aborted && attempt < retries) {
        console.warn(
          `[RAG] Embed attempt ${attempt + 1}/${retries + 1} timed out (${timeoutMs}ms), retrying…`,
        );
        await new Promise((r) => setTimeout(r, 400));
        continue;
      }
      throw aborted ? new Error('embedding timeout') : err;
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError instanceof Error ? lastError : new Error('embedding failed');
}

export function isEmbeddingTimeout(err: unknown): boolean {
  return err instanceof Error && err.message === 'embedding timeout';
}
