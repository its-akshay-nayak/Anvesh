import { embed, tool } from 'ai';
import { PgVector } from '@mastra/pg';
import { z } from 'zod';
import type { Session } from 'next-auth';
import type { DataStreamWriter } from 'ai';
import { rerank } from '@mastra/rag';
import { getEmbeddingModel } from '@/lib/ai/embeddings';
import { resolveSmallModel } from '@/lib/ai/providers';

interface SearchKnowledgeBaseProps {
  session: Session;
  dataStream: DataStreamWriter;
  /** Optional: limit search to a specific set of file IDs (e.g. for a chatbot knowledge base) */
  fileIds?: string[];
}

export const searchKnowledgeBase = ({
  session,
  dataStream,
  fileIds,
}: SearchKnowledgeBaseProps) =>
  tool({
    description: 'Search the knowledge base for relevant information',
    parameters: z.object({
      query: z.string(),
    }),
    execute: async ({ query }) => {
      const { embedding } = await embed({
        value: query,
        model: getEmbeddingModel(),
      });

      const pgVector = new PgVector({
        connectionString: process.env.POSTGRES_URL as string,
      });

      const filter =
        fileIds && fileIds.length > 0
          ? { fileId: fileIds }
          : { userId: session.user.id };

      const results = await pgVector.query({
        indexName: process.env.INDEX_NAME as string,
        queryVector: embedding,
        topK: 10,
        filter,
      });

      const rerankedResults = await rerank(results, query, resolveSmallModel(), {
        topK: 5,
      });

      for (const result of rerankedResults) {
        dataStream.writeSource({
          id: result.result.id,
          url: result.result.metadata?.blobUrl,
          title: result.result.metadata?.title,
          sourceType: 'url',
          providerMetadata: result.result.metadata,
        });
      }

      return rerankedResults;
    },
  });
