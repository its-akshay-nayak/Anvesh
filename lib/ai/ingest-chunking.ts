/**
 * Document chunking for vector ingest.
 * Short documents stay as one chunk so sections (e.g. education + experience
 * on a resume) are never split across unrelated vector hits.
 */

import { MDocument } from '@mastra/rag';

const WHOLE_DOC_CHAR_LIMIT = 6000;
const CHUNK_SIZE = 2500;
const CHUNK_OVERLAP = 250;

export interface IngestChunk {
  text: string;
  metadata: Record<string, unknown>;
}

export async function chunkDocumentPages(
  pages: string[],
  fileName: string,
): Promise<IngestChunk[]> {
  const fullText = pages.join('\n\n').trim();
  if (!fullText) return [];

  if (fullText.length <= WHOLE_DOC_CHAR_LIMIT) {
    return [
      {
        text: fullText,
        metadata: {
          page: 1,
          fileName,
          chunkStrategy: 'whole-document',
        },
      },
    ];
  }

  const chunkingTasks = pages.map(async (page, i) => {
    const doc = MDocument.fromText(page);
    const pageChunks = await doc.chunk({
      strategy: 'recursive',
      size: CHUNK_SIZE,
      overlap: CHUNK_OVERLAP,
      separator: '\n',
    });
    return pageChunks.map((chunk) => ({
      text: chunk.text,
      metadata: {
        ...chunk.metadata,
        page: i + 1,
        fileName,
        chunkStrategy: 'recursive',
      },
    }));
  });

  return (await Promise.all(chunkingTasks)).flat();
}
