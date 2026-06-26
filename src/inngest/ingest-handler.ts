import {
  updateManagedFile,
  getAllTags,
  setFileEmbeddingState,
} from '@/lib/db/queries';
import { embedMany, streamText } from 'ai';
import { store as vectorStore } from '@/lib/db/vector-store';
import { getEmbeddingModel } from '@/lib/ai/embeddings';
import { resolveSmallModel } from '@/lib/ai/providers';
import { chunkDocumentPages } from '@/lib/ai/ingest-chunking';
import {
  chunkArray,
  ingestEmbedBatchSize,
  ingestParsePageBatch,
  ingestSummarySkipChars,
  ingestSummaryTimeoutMs,
  ingestUpsertBatchSize,
} from '@/lib/ai/ingest-batches';
import { z } from 'zod';
import {
  extractTextFromBuffer,
  isSupportedMimeType,
} from '@/lib/ai/file-parsers';
import {
  extractPdfPageRange,
  getPdfPageCount,
} from '@/lib/ai/pdf-extract';

const summaryTagsSchema = z.object({
  summary: z.string(),
  tags: z.array(z.string()).max(5),
});

function parseSummaryTags(
  raw: string,
  fallbackSummary: string,
): { summary: string; tags: string[] } {
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    return { summary: fallbackSummary, tags: [] };
  }
  try {
    const parsed = summaryTagsSchema.safeParse(JSON.parse(jsonMatch[0]));
    if (parsed.success) return parsed.data;
  } catch {
    /* fall through */
  }
  return { summary: fallbackSummary, tags: [] };
}

async function fetchBlobBuffer(blobUrl: string): Promise<ArrayBuffer> {
  const response = await fetch(blobUrl);
  if (!response.ok) {
    throw new Error(`Failed to fetch file from blob: ${response.statusText}`);
  }
  return response.arrayBuffer();
}

async function parseDocumentPages(
  step: {
    run: (name: string, fn: () => Promise<unknown>) => Promise<unknown>;
  },
  blobUrl: string,
  mimeType: string,
  name: string,
  managedFileId: string,
): Promise<string[]> {
  if (mimeType === 'application/pdf') {
    const pageCount = (await step.run('pdf-page-count', async () => {
      const buffer = await fetchBlobBuffer(blobUrl);
      const fileSizeMB = (buffer.byteLength / 1024 / 1024).toFixed(1);
      console.log(`[ingest] PDF ${managedFileId} (${fileSizeMB} MB)`);
      return getPdfPageCount(buffer);
    })) as number;

    if (pageCount === 0) {
      throw new Error('No pages found in PDF');
    }

    const batchSize = ingestParsePageBatch();
    const batches = chunkArray(
      Array.from({ length: pageCount }, (_, i) => i + 1),
      batchSize,
    );

    const allPages: string[] = [];
    for (let b = 0; b < batches.length; b++) {
      const startPage = batches[b][0];
      const endPage = batches[b][batches[b].length - 1];
      const pages = (await step.run(`parse-pages-${b}`, async () => {
        const buffer = await fetchBlobBuffer(blobUrl);
        return extractPdfPageRange(buffer, startPage, endPage);
      })) as string[];
      allPages.push(...pages);
    }

    if (allPages.length === 0) {
      throw new Error('No text could be extracted from this PDF');
    }
    return allPages;
  }

  return (await step.run('fetch-and-parse', async () => {
    console.log(`[ingest] Fetching file ${managedFileId} from blob`);
    const buffer = await fetchBlobBuffer(blobUrl);
    const fileSizeMB = (buffer.byteLength / 1024 / 1024).toFixed(1);
    console.log(`[ingest] Parsing file ${managedFileId} (${fileSizeMB} MB)`);
    const pages = await extractTextFromBuffer(buffer, mimeType, name);
    if (!pages || pages.length === 0) {
      throw new Error('No text could be extracted from this file');
    }
    return pages;
  })) as string[];
}

export interface FileEmbedRequestedEvent {
  name: 'file/embed.requested';
  data: {
    managedFileId: string;
    name: string;
    blobUrl: string;
    blobDownloadUrl: string;
    mimeType: string;
  };
  user: {
    id: string;
  };
}

export async function handleEmbedOnFailure({
  event,
  error,
}: {
  event: { data: { event?: { data?: FileEmbedRequestedEvent['data'] } } };
  error: unknown;
}) {
  const payload = event.data.event?.data;
  if (!payload?.managedFileId) return;
  await setFileEmbeddingState(payload.managedFileId, {
    embeddingStatus: 'error',
    embeddingError:
      error instanceof Error
        ? error.message.slice(0, 500)
        : 'Indexing failed after retries',
    isEmbedded: false,
  });
}

export async function handleEmbedFileUpload(ctx: {
  event: FileEmbedRequestedEvent;
  step: {
    run: (name: string, fn: () => Promise<unknown>) => Promise<unknown>;
  };
}) {
  const { event, step } = ctx;
  const { managedFileId, name, blobUrl, blobDownloadUrl, mimeType } =
    event.data;
  const { id: userId } = event.user;

  await step.run('mark-processing', async () => {
    await setFileEmbeddingState(managedFileId, {
      embeddingStatus: 'processing',
      embeddingError: null,
    });
  });

  if (!isSupportedMimeType(mimeType)) {
    await setFileEmbeddingState(managedFileId, {
      embeddingStatus: 'error',
      embeddingError: `Unsupported file type: ${mimeType}`,
      isEmbedded: false,
    });
    return { success: false, message: 'Unsupported mimeType' };
  }

  const fileContentText = await parseDocumentPages(
    step,
    blobUrl,
    mimeType,
    name,
    managedFileId,
  );

  const existingTags = await getAllTags(userId);
  const fullText = fileContentText.join('\n');
  const excerpt = fullText.slice(0, 8000);
  const fallbackSummary = excerpt.slice(0, 300) || name;

  const { summary, tags } = (await step.run(
    'generate-summary-and-tags',
    async () => {
      if (fullText.length > ingestSummarySkipChars()) {
        return { summary: fallbackSummary, tags: [] as string[] };
      }

      const timeoutMs = ingestSummaryTimeoutMs();
      const llmPromise = (async () => {
        const result = streamText({
          model: resolveSmallModel(),
          prompt: `Extract a short summary and up to 5 tags from the document text below.
When choosing tags, prefer existing tags if they fit: [${existingTags.join(', ')}].
Only reuse tags from that list — do not invent new ones unless none apply.

Respond with ONLY valid JSON (no markdown, no explanation):
{"summary":"one or two sentence summary","tags":["tag1","tag2"]}

Document text:
${excerpt}`,
          maxTokens: 500,
          temperature: 0.2,
        });

        let text = '';
        for await (const chunk of result.textStream) {
          text += chunk;
        }
        return parseSummaryTags(text, fallbackSummary);
      })();

      const timed = Promise.race([
        llmPromise,
        new Promise<{ summary: string; tags: string[] }>((resolve) =>
          setTimeout(
            () => resolve({ summary: fallbackSummary, tags: [] }),
            timeoutMs,
          ),
        ),
      ]);

      return timed;
    },
  )) as { summary: string; tags: string[] };

  const chunks = (await step.run('chunk-document', async () => {
    return chunkDocumentPages(fileContentText, name);
  })) as Awaited<ReturnType<typeof chunkDocumentPages>>;
  console.log(`[ingest] Successfully generated ${chunks.length} chunks`);

  const embedBatches = chunkArray(chunks, ingestEmbedBatchSize());
  const allEmbeddings: number[][] = [];

  for (let i = 0; i < embedBatches.length; i++) {
    const batch = embedBatches[i];
    const { embeddings } = (await step.run(`embed-batch-${i}`, async () => {
      return embedMany({
        values: batch.map((chunk) => chunk.text),
        model: getEmbeddingModel(),
      });
    })) as { embeddings: number[][] };
    allEmbeddings.push(...embeddings);
  }
  console.log(`[ingest] Successfully generated ${allEmbeddings.length} embeddings`);

  const rows = chunks.map((chunk, index) => ({
    vector: allEmbeddings[index],
    metadata: {
      text: chunk.text,
      fileId: managedFileId,
      fileName: name,
      blobDownloadUrl,
      blobUrl,
      mimeType,
      userId,
      ...chunk.metadata,
    },
  }));

  const upsertBatches = chunkArray(rows, ingestUpsertBatchSize());
  for (let i = 0; i < upsertBatches.length; i++) {
    const batch = upsertBatches[i];
    await step.run(`upsert-batch-${i}`, async () => {
      return vectorStore.upsert({
        indexName: process.env.INDEX_NAME as string,
        vectors: batch.map((r) => r.vector),
        metadata: batch.map((r) => r.metadata),
      });
    });
  }
  console.log(`[ingest] Successfully upserted ${allEmbeddings.length} embeddings`);

  await step.run('update-db-status', async () => {
    return updateManagedFile({
      id: managedFileId,
      isEmbedded: true,
      embeddingStatus: 'ready',
      embeddingError: null,
      aiSummary: summary,
      tags,
    });
  });
  console.log(`[ingest] Successfully marked file ${managedFileId} as embedded`);

  return {
    success: true,
    message: `File ${managedFileId} processed and embedded.`,
    chunks: chunks.length,
    embedBatches: embedBatches.length,
  };
}
