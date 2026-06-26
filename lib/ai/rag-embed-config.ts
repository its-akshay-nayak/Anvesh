/** Chat-time query embedding options (env-tunable). */

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isNaN(n) || n <= 0 ? fallback : n;
}

export function getChatEmbedOptions(): {
  timeoutMs: number;
  retries: number;
} {
  return {
    timeoutMs: envInt('RAG_EMBED_TIMEOUT_MS', 45_000),
    retries: envInt('RAG_EMBED_RETRIES', 2),
  };
}
