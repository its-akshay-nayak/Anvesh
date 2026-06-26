/** Tunable ingest batch sizes — each Inngest step must finish within ~10s on Vercel Hobby. */

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isNaN(n) || n <= 0 ? fallback : n;
}

/** Chunks embedded per Inngest step (HF cold start can take 8s+). */
export function ingestEmbedBatchSize(): number {
  return envInt('INGEST_EMBED_BATCH', 3);
}

/** PDF pages parsed per Inngest step. */
export function ingestParsePageBatch(): number {
  return envInt('INGEST_PARSE_PAGE_BATCH', 10);
}

/** Vector rows upserted per Inngest step. */
export function ingestUpsertBatchSize(): number {
  return envInt('INGEST_UPSERT_BATCH', 24);
}

/** Skip slow LLM summary above this extracted character count. */
export function ingestSummarySkipChars(): number {
  return envInt('INGEST_SUMMARY_SKIP_CHARS', 12_000);
}

/** Max wait for LLM summary step on Hobby (ms). */
export function ingestSummaryTimeoutMs(): number {
  return envInt('INGEST_SUMMARY_TIMEOUT_MS', 8_000);
}

/** Vercel serverless request body limit — use client blob upload above this. */
export const VERCEL_DIRECT_UPLOAD_MAX_BYTES = 4 * 1024 * 1024;

export function chunkArray<T>(items: T[], size: number): T[][] {
  const batches: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    batches.push(items.slice(i, i + size));
  }
  return batches;
}
