import { inngest } from './client';
import type { FileEmbedRequestedEvent } from './ingest-handler';

/** Thin registration — heavy deps load inside ingest-handler at runtime only. */
export const embedFileOnUpload = inngest.createFunction(
  {
    id: 'embed-file-on-upload',
    name: 'Embed File on Upload',
    retries: 3,
    onFailure: async (ctx) => {
      const { handleEmbedOnFailure } = await import('./ingest-handler');
      return handleEmbedOnFailure(
        ctx as Parameters<typeof handleEmbedOnFailure>[0],
      );
    },
  },
  { event: 'file/embed.requested' as FileEmbedRequestedEvent['name'] },
  async (ctx) => {
    const { handleEmbedFileUpload } = await import('./ingest-handler');
    return handleEmbedFileUpload(
      ctx as Parameters<typeof handleEmbedFileUpload>[0],
    );
  },
);
