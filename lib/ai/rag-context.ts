/**
 * lib/ai/rag-context.ts
 *
 * Shared RAG context builder used by:
 *   - /api/public/chat          (student-facing chatbot)
 *   - /api/(app)/chat           (internal professor assistant)
 *   - searchKnowledgeBase tool  (in-chat KB lookup)
 *
 * Pipeline (domain-agnostic — works for any file type / chatbot):
 *   1. Embed the user's question
 *   2. pgvector similarity search (scoped to this bot's fileIds)
 *   3. Batch LLM rerank — one call scores all candidates (any subject)
 *   4. Token budget + source manifest for the chat model
 */

import { PgVector } from '@mastra/pg';
import { batchRerankChunks } from './batch-rerank';
import { getEmbeddingModel } from './embeddings';
import { embedQuery, isEmbeddingTimeout } from './embed-query';
import { getChatEmbedOptions } from './rag-embed-config';
import { formatSourceDisplayTitle } from '@/lib/chatbot/source-display';
import {
  chunkText,
  contextChunkLimit,
  normalizeVectorHits,
  isLlmRerankEnabled,
  vectorFetchK,
  type VectorHit,
} from './rag-retrieval';
import { applyTokenBudget } from './token-budget';

export interface RAGSource {
  id: string;
  url: string;
  title: string;
  snippet?: string;
  page?: number;
  citationIndex?: number;
}

export interface RAGContextResult {
  contextText: string;
  sources: RAGSource[];
  ragUsed: boolean;
  fileManifest: string;
  ragFailureNote?: string;
}

export interface LinkedFile {
  id: string;
  name: string;
  aiSummary?: string | null;
  blobUrl?: string | null;
}

export async function buildRAGContext(
  query: string,
  fileIds: string[],
  linkedFiles: LinkedFile[],
  maxContextTokens = 0,
): Promise<RAGContextResult> {
  const fileManifest =
    linkedFiles.length > 0
      ? `\nAvailable course materials (${linkedFiles.length} file${linkedFiles.length !== 1 ? 's' : ''}):\n${
          linkedFiles
            .map(
              (f, i) =>
                `  ${i + 1}. ${f.name}${f.aiSummary ? ` — ${f.aiSummary.slice(0, 120)}` : ''}`,
            )
            .join('\n')
        }`
      : '';

  if (fileIds.length === 0) {
    return {
      contextText: '',
      sources: [],
      ragUsed: false,
      fileManifest,
    };
  }

  let embeddingModel: ReturnType<typeof getEmbeddingModel>;
  try {
    embeddingModel = getEmbeddingModel();
  } catch {
    return {
      contextText: '',
      sources: [],
      ragUsed: false,
      fileManifest,
      ragFailureNote:
        'Document search is currently unavailable (no embedding provider configured). ' +
        'Answer from general knowledge only and be transparent about this limitation.',
    };
  }

  try {
    const embedOpts = getChatEmbedOptions();
    const embedding = await embedQuery(query.trim(), embeddingModel, embedOpts);

    const pgVector = new PgVector({
      connectionString: process.env.POSTGRES_URL as string,
    });

    const fetchK = vectorFetchK(fileIds.length);
    const limit = contextChunkLimit(fileIds.length);

    const results = await pgVector.query({
      indexName: process.env.INDEX_NAME as string,
      queryVector: embedding,
      topK: fetchK,
      filter: { fileId: fileIds },
    });

    if (results.length === 0) {
      return { contextText: '', sources: [], ragUsed: false, fileManifest };
    }

    let ranked: VectorHit[];

    if (isLlmRerankEnabled() && results.length > 1) {
      try {
        ranked = await batchRerankChunks(
          query,
          normalizeVectorHits(results),
          limit,
        );
      } catch (err) {
        console.warn('[RAG] Batch rerank failed, falling back to vector order:', err);
        ranked = normalizeVectorHits(results).slice(0, limit);
      }
    } else {
      ranked = normalizeVectorHits(results).slice(0, limit);
    }

    const budgeted = applyTokenBudget(ranked, chunkText, maxContextTokens);

    if (budgeted.length === 0) {
      return { contextText: '', sources: [], ragUsed: false, fileManifest };
    }

    const nameByFileId = new Map(linkedFiles.map((f) => [f.id, f.name]));
    const { sources, contextText } = _buildSourcesAndContext(budgeted, nameByFileId);

    return { contextText, sources, ragUsed: true, fileManifest };
  } catch (err) {
    if (isEmbeddingTimeout(err)) {
      console.warn('[RAG] Embedding timed out — answering without document search');
    } else {
      console.error('[RAG] Search failed:', err);
    }
    return {
      contextText: '',
      sources: [],
      ragUsed: false,
      fileManifest,
      ragFailureNote: isEmbeddingTimeout(err)
        ? 'Document search timed out while connecting to the embedding service (common on first query after idle). ' +
          'Tell the student to send the same question again in a few seconds — search usually works on the second try. ' +
          'If it keeps failing, the course admin should add JINA_API_KEY or OPENAI_API_KEY for faster embeddings.'
        : 'Document search is temporarily unavailable. ' +
          'Answer from general knowledge only and be transparent about this limitation.',
    };
  }
}

function _safeHostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

function _buildSourcesAndContext(
  chunks: VectorHit[],
  nameByFileId: Map<string, string>,
): { sources: RAGSource[]; contextText: string } {
  const seen = new Set<string>();
  const sources: RAGSource[] = [];
  const contextParts: string[] = [];

  for (const chunk of chunks) {
    const rawUrl = String(chunk.metadata?.blobUrl ?? '');
    const fileId = String(chunk.metadata?.fileId ?? '');
    const rawTitle = String(
      nameByFileId.get(fileId) ??
        chunk.metadata?.title ??
        chunk.metadata?.fileName ??
        'Document',
    );
    const isWeb = chunk.metadata?.type === 'crawled';
    const displayTitle = isWeb
      ? `Web: ${_safeHostname(rawUrl)}`
      : formatSourceDisplayTitle(rawTitle);
    const dedupeKey = `${rawUrl}|${displayTitle}`;

    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const citationIndex = sources.length + 1;
    const text = chunkText(chunk);
    const pageRaw = chunk.metadata?.page;
    const page =
      typeof pageRaw === 'number'
        ? pageRaw
        : Number.parseInt(String(pageRaw ?? ''), 10) || undefined;

    const source: RAGSource = {
      id: chunk.id,
      url: rawUrl,
      title: displayTitle,
      snippet: text.slice(0, 220).replace(/\s+/g, ' ').trim(),
      ...(page && page > 0 ? { page } : {}),
      citationIndex,
    };
    sources.push(source);
    contextParts.push(`[Source ${citationIndex}: ${displayTitle}]\n${text}`);
  }

  return {
    sources,
    contextText: contextParts.join('\n\n'),
  };
}
