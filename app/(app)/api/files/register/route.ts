import { NextResponse } from 'next/server';
import { z } from 'zod';

import { auth } from '@/app/(auth)/auth';
import { registerUploadedFile } from '@/lib/files/register-uploaded-file';

const RegisterSchema = z.object({
  name: z.string().min(1).max(512),
  blobUrl: z.string().url(),
  blobDownloadUrl: z.string().url(),
  mimeType: z.string().min(1),
  size: z.number().int().positive().max(200 * 1024 * 1024),
  folderId: z.string().uuid().nullable().optional(),
  chatbotId: z.string().uuid().optional(),
  tags: z.array(z.string()).max(10).optional(),
});

export const maxDuration = 10;

/** Register a file already uploaded to Vercel Blob (client-side upload path). */
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = RegisterSchema.parse(await request.json());
    const result = await registerUploadedFile({
      userId: session.user.id,
      name: body.name,
      blobUrl: body.blobUrl,
      blobDownloadUrl: body.blobDownloadUrl,
      mimeType: body.mimeType,
      size: body.size,
      folderId: body.folderId ?? null,
      tags: body.tags,
      chatbotId: body.chatbotId ?? null,
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error('[files/register]', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : 'Failed to register file',
      },
      { status: 500 },
    );
  }
}
