import {
  createManagedFile,
  type NewManagedFile,
  createTagIfNotExists,
  getChatbotById,
  linkFileToChatbot,
} from '@/lib/db/queries';
import { inngest } from '@/src/inngest/client';

export interface RegisterUploadedFileInput {
  userId: string;
  name: string;
  blobUrl: string;
  blobDownloadUrl: string;
  mimeType: string;
  size: number;
  folderId?: string | null;
  tags?: string[];
  chatbotId?: string | null;
}

export async function registerUploadedFile(input: RegisterUploadedFileInput) {
  const tags = (input.tags ?? []).filter((t) => typeof t === 'string').slice(0, 10);

  for (const tag of tags) {
    await createTagIfNotExists(tag, input.userId);
  }

  const newFileData: NewManagedFile = {
    name: input.name,
    blobUrl: input.blobUrl,
    blobDownloadUrl: input.blobDownloadUrl,
    mimeType: input.mimeType,
    size: input.size,
    aiSummary: null,
    tags,
    userId: input.userId,
    folderId: input.folderId ?? null,
  };

  const newDbFile = await createManagedFile(newFileData);
  if (!newDbFile) {
    throw new Error('Failed to save file metadata');
  }

  await inngest.send({
    name: 'file/embed.requested',
    data: {
      managedFileId: newDbFile.id,
      name: newDbFile.name,
      blobUrl: newDbFile.blobUrl,
      blobDownloadUrl: newDbFile.blobDownloadUrl,
      mimeType: newDbFile.mimeType,
    },
    user: { id: input.userId },
  });

  if (input.chatbotId) {
    const bot = await getChatbotById(input.chatbotId);
    if (bot && bot.userId === input.userId) {
      await linkFileToChatbot(input.chatbotId, newDbFile.id);
    }
  }

  return {
    fileId: newDbFile.id,
    linkedChatbotId: input.chatbotId ?? undefined,
  };
}
