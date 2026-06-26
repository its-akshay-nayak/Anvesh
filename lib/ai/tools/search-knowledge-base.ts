import { tool } from 'ai';
import { z } from 'zod';
import type { Session } from 'next-auth';
import type { DataStreamWriter } from 'ai';
import { buildRAGContext } from '@/lib/ai/rag-context';
import type { LinkedFile } from '@/lib/ai/rag-context';
import { getManagedFilesByUserId } from '@/lib/db/queries';

interface SearchKnowledgeBaseProps {
  session: Session;
  dataStream: DataStreamWriter;
  /** Limit search to specific file IDs (e.g. for a chatbot knowledge base) */
  fileIds?: string[];
  /**
   * Maximum total tokens of context to return.
   * 0 or undefined = no limit.
   */
  maxContextTokens?: number;
}

export const searchKnowledgeBase = ({
  session,
  dataStream,
  fileIds,
  maxContextTokens = 0,
}: SearchKnowledgeBaseProps) =>
  tool({
    description:
      'Search the knowledge base for relevant information from uploaded documents. ' +
      'Use this when the user asks about something that might be in their private documents.',
    parameters: z.object({
      query: z.string().describe('The search query to find relevant information'),
    }),
    execute: async ({ query }) => {
      // Resolve the file IDs to search — either scoped to a chatbot or all user files
      let resolvedFileIds: string[] = fileIds ?? [];
      let linkedFiles: LinkedFile[] = [];

      if (!fileIds || fileIds.length === 0) {
        // Fall back to all files owned by this user
        try {
          const userFiles = await getManagedFilesByUserId(session.user.id);
          resolvedFileIds = userFiles.filter((f) => f.isEmbedded).map((f) => f.id);
          linkedFiles = userFiles.map((f) => ({
            id: f.id,
            name: f.name,
            aiSummary: f.aiSummary,
            blobUrl: f.blobUrl,
          }));
        } catch {
          return {
            error: 'Could not retrieve file list.',
            contextText: '',
            sources: [],
            ragUsed: false,
            fileManifest: '',
          };
        }
      }

      const result = await buildRAGContext(
        query,
        resolvedFileIds,
        linkedFiles,
        maxContextTokens,
      );

      // Write sources to the data stream so the UI can render citations
      for (const src of result.sources) {
        dataStream.writeSource({
          id: src.id,
          url: src.url,
          title: src.title,
          sourceType: 'url',
          ...(src.snippet ? { snippet: src.snippet } : {}),
          ...(src.page ? { page: src.page } : {}),
          ...(src.citationIndex ? { citationIndex: src.citationIndex } : {}),
        });
      }

      if (result.ragFailureNote) {
        return {
          error: result.ragFailureNote,
          contextText: '',
          sources: [],
          ragUsed: false,
          fileManifest: result.fileManifest,
        };
      }

      if (!result.ragUsed) {
        return {
          message:
            'No relevant content found in the knowledge base for this query. ' +
            'The user may be asking about something not covered in their documents.',
          contextText: '',
          sources: [],
          ragUsed: false,
          fileManifest: result.fileManifest,
        };
      }

      return {
        contextText: result.contextText,
        sources: result.sources,
        ragUsed: true,
        fileManifest: result.fileManifest,
      };
    },
  });
