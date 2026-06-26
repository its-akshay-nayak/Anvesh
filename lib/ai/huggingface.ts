/**
 * Hugging Face Inference Providers — chat + embeddings on the free tier.
 *
 * Chat:  https://router.huggingface.co/v1
 * Embed: https://router.huggingface.co/hf-inference/.../feature-extraction
 *
 * api-inference.huggingface.co was shut down — use router.huggingface.co only.
 * Same HF_API_KEY for both. Enable "Make calls to Inference Providers" on your token.
 */

import { createOpenAI } from '@ai-sdk/openai';
import type { EmbeddingModelV1 } from '@ai-sdk/provider';
import type { LanguageModel } from 'ai';

/** Default embedding model on the free HF router (1024-dim, multilingual). */
export const HF_DEFAULT_EMBEDDING_MODEL = 'BAAI/bge-m3';

/** Default small/fast HF chat model — used for summaries, tags, background tasks */
export const HF_SMALL_CHAT_MODEL = 'meta-llama/Llama-3.1-8B-Instruct';

const HF_FEATURE_EXTRACTION_BASE =
  'https://router.huggingface.co/hf-inference/models';

function parseFeatureExtractionResponse(
  data: unknown,
  count: number,
): number[][] {
  if (!Array.isArray(data)) {
    throw new Error(
      `[HF] Unexpected embedding response: ${JSON.stringify(data).slice(0, 200)}`,
    );
  }

  // Single string input → flat number[]; batch → number[][]
  if (count === 1 && data.length > 0 && typeof data[0] === 'number') {
    return [data as number[]];
  }

  if (
    data.length === count &&
    data.every((row) => Array.isArray(row) && row.every((v) => typeof v === 'number'))
  ) {
    return data as number[][];
  }

  throw new Error(
    `[HF] Expected ${count} embedding(s), got malformed response`,
  );
}

function truncateEmbedding(vector: number[], dimensions?: number): number[] {
  if (!dimensions || dimensions >= vector.length) return vector;
  return vector.slice(0, dimensions);
}

/** Feature-extraction API on the HF Inference router (replaces deprecated api-inference). */
export function createHuggingFaceEmbeddingModel(
  modelId: string,
  options: { dimensions?: number } = {},
): EmbeddingModelV1<string> {
  const { dimensions } = options;

  return {
    specificationVersion: 'v1',
    provider: 'huggingface.embedding',
    modelId,
    maxEmbeddingsPerCall: 32,
    supportsParallelCalls: false,
    async doEmbed({ values, abortSignal }) {
      const apiKey = process.env.HF_API_KEY?.trim();
      if (!apiKey) {
        throw new Error('[HF] HF_API_KEY is required for embeddings');
      }

      const url = `${HF_FEATURE_EXTRACTION_BASE}/${modelId}/pipeline/feature-extraction`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ inputs: values, normalize: true }),
        signal: abortSignal,
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(
          `[HF] Embedding failed (${response.status}) for ${modelId}: ${errText.slice(0, 300)}`,
        );
      }

      const data: unknown = await response.json();
      const embeddings = parseFeatureExtractionResponse(data, values.length).map(
        (vector) => truncateEmbedding(vector, dimensions),
      );

      return { embeddings };
    },
  };
}

export function getHuggingFaceChatClient() {
  return createOpenAI({
    baseURL: 'https://router.huggingface.co/v1',
    apiKey: process.env.HF_API_KEY ?? '',
  });
}

/** Returns a v1-spec LanguageModel — no adaptModel() wrapper needed. */
export function resolveHuggingFaceChatModel(modelId: string): LanguageModel {
  return getHuggingFaceChatClient()(modelId) as unknown as LanguageModel;
}

export function isHuggingFaceChatConfigured(): boolean {
  return !!process.env.HF_API_KEY?.trim();
}
