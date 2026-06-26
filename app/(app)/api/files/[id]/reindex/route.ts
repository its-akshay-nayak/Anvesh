import { auth } from '@/app/(auth)/auth';
import { getManagedFileById, setFileEmbeddingState } from '@/lib/db/queries';
import { inngest } from '@/src/inngest/client';

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const file = await getManagedFileById(id);
  if (!file) return Response.json({ error: 'Not found' }, { status: 404 });
  if (file.userId !== session.user.id) {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  await setFileEmbeddingState(id, {
    embeddingStatus: 'pending',
    embeddingError: null,
    isEmbedded: false,
  });

  await inngest.send({
    name: 'file/embed.requested',
    data: {
      managedFileId: file.id,
      name: file.name,
      blobUrl: file.blobUrl,
      blobDownloadUrl: file.blobDownloadUrl ?? file.blobUrl,
      mimeType: file.mimeType,
    },
    user: { id: session.user.id },
  });

  return Response.json({ success: true });
}
