/**
 * Single-call LLM rerank — one fast request scores all candidates at once.
 * Domain-agnostic (works for any document type). Replaces per-chunk reranking.
 */

import { streamText } from 'ai';
import { z } from 'zod';
import { resolveSmallModel } from './providers';
import { chunkText, type VectorHit } from './rag-retrieval';

const rankedSchema = z.object({
  rankedIds: z.array(z.number()),
});

function parseRankedIds(raw: string, maxId: number, topK: number): number[] {
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return [];
  try {
    const parsed = rankedSchema.safeParse(JSON.parse(jsonMatch[0]));
    if (!parsed.success) return [];
    const seen = new Set<number>();
    const out: number[] = [];
    for (const id of parsed.data.rankedIds) {
      if (id < 0 || id >= maxId || seen.has(id)) continue;
      seen.add(id);
      out.push(id);
      if (out.length >= topK) break;
    }
    return out;
  } catch {
    return [];
  }
}

export async function batchRerankChunks(
  query: string,
  chunks: VectorHit[],
  topK: number,
): Promise<VectorHit[]> {
  if (chunks.length <= 1) return chunks.slice(0, topK);
  if (chunks.length <= topK) return chunks;

  const previews = chunks
    .map((c, i) => `[${i}] ${chunkText(c).slice(0, 400)}`)
    .join('\n\n');

  try {
    const result = streamText({
      model: resolveSmallModel(),
      prompt: `You are a search relevance ranker. Given a user question and numbered document excerpts, return the ids of the ${topK} most relevant excerpts for answering the question, best match first.

Respond with ONLY valid JSON:
{"rankedIds":[0,2,1]}

User question:
${query}

Document excerpts:
${previews}`,
      maxTokens: 120,
      temperature: 0,
    });

    let text = '';
    for await (const part of result.textStream) text += part;

    const ids = parseRankedIds(text, chunks.length, topK);
    if (ids.length === 0) return chunks.slice(0, topK);

    const ranked = ids.map((id) => chunks[id]);
    for (const chunk of chunks) {
      if (ranked.length >= topK) break;
      if (!ranked.includes(chunk)) ranked.push(chunk);
    }
    return ranked.slice(0, topK);
  } catch (err) {
    console.warn('[RAG] Batch rerank failed, using vector order:', err);
    return chunks.slice(0, topK);
  }
}
