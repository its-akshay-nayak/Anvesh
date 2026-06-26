import { inngest } from './client';

/** Keep the embedding provider warm — reduces HF cold-start timeouts in chat. */
export const embeddingWarmup = inngest.createFunction(
  { id: 'embedding-warmup', name: 'Embedding Warmup' },
  { cron: '*/10 * * * *' },
  async () => {
    const { runEmbeddingWarmup } = await import('./embedding-warmup-handler');
    return runEmbeddingWarmup();
  },
);
