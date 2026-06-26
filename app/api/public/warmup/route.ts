import { getEmbeddingModel } from '@/lib/ai/embeddings';
import { runEmbeddingWarmup } from '@/src/inngest/embedding-warmup-handler';

export const maxDuration = 60;

/** Pre-warm HF / embedding provider when a student opens the chat (fire-and-forget). */
export async function GET() {
  try {
    getEmbeddingModel();
  } catch {
    return Response.json({ ok: false, reason: 'no provider' }, { status: 503 });
  }

  const result = await runEmbeddingWarmup();
  return Response.json(result, { status: result.ok ? 200 : 503 });
}
