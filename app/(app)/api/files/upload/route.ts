import { put } from '@vercel/blob';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { auth } from '@/app/(auth)/auth';
import { VERCEL_DIRECT_UPLOAD_MAX_BYTES } from '@/lib/ai/ingest-batches';
import { registerUploadedFile } from '@/lib/files/register-uploaded-file';

const FileSchema = z.object({
  file: z
    .instanceof(Blob)
    .refine((file) => file.size <= 200 * 1024 * 1024, {
      message: 'File size should be less than 200MB',
    })
    .refine((file) => file.size <= VERCEL_DIRECT_UPLOAD_MAX_BYTES, {
      message:
        'Files over 4 MB must use client upload — refresh and try again.',
    })
    .refine(
      (file) =>
        [
          'application/pdf',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          'text/csv',
          'application/csv',
          'application/json',
          'text/plain',
          'text/markdown',
          'text/x-markdown',
        ].includes(file.type),
      {
        message:
          'Invalid file type. Supported types: PDF, DOCX, PPTX, CSV, JSON, TXT, MD',
      },
    ),
});

export const maxDuration = 10;

/** Direct upload for files ≤ 4 MB (Vercel Hobby body limit). */
export async function POST(request: Request) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (request.body === null) {
    return new Response('Request body is empty', { status: 400 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file') as Blob;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const validatedFile = FileSchema.safeParse({ file });

    if (!validatedFile.success) {
      const errorMessage = validatedFile.error.issues
        .map((issue) => issue.message)
        .join(', ');

      return NextResponse.json({ error: errorMessage }, { status: 400 });
    }

    const originalFilename = (formData.get('file') as File).name;
    const fileBuffer = await file.arrayBuffer();

    const blobData = await put(originalFilename, fileBuffer, {
      access: 'public',
    });

    const needToEmbed = formData.get('needToEmbed') === 'true';
    if (!needToEmbed) {
      return NextResponse.json({ success: true }, { status: 200 });
    }

    const tagsParam = formData.get('tags');
    let tags: string[] = [];
    if (tagsParam) {
      const parsedTags = JSON.parse(tagsParam as string);
      if (Array.isArray(parsedTags)) {
        tags = parsedTags.filter((tag) => typeof tag === 'string').slice(0, 10);
      }
    }

    const folderIdParam = formData.get('folderId');
    const folderId =
      folderIdParam && typeof folderIdParam === 'string'
        ? folderIdParam
        : null;

    const chatbotId = formData.get('chatbotId');
    const chatbotIdStr =
      typeof chatbotId === 'string' && chatbotId.length > 0
        ? chatbotId
        : null;

    const result = await registerUploadedFile({
      userId: session.user.id,
      name: originalFilename,
      blobUrl: blobData.url,
      blobDownloadUrl: blobData.url,
      mimeType: file.type,
      size: file.size,
      folderId,
      tags,
      chatbotId: chatbotIdStr,
    });

    return NextResponse.json({
      success: true,
      fileId: result.fileId,
      blob: blobData,
      linkedChatbotId: result.linkedChatbotId,
    });
  } catch (error) {
    let errorMessage = 'Failed to process request';
    if (error instanceof Error) {
      errorMessage = error.message;
    }
    console.error('Upload API error:', error);
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
