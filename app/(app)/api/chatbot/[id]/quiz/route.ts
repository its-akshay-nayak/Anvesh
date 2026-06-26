import { auth } from '@/app/(auth)/auth';
import { getChatbotById, getFilesByChatbotId } from '@/lib/db/queries';
import { resolveSmallModel } from '@/lib/ai/providers';
import { generateObject } from 'ai';
import { z } from 'zod';
import { extractText, getDocumentProxy } from 'unpdf';

const questionSchema = z.object({
  questions: z.array(
    z.object({
      question: z.string(),
      options: z.array(z.string()).length(4),
      correctIndex: z.number().min(0).max(3),
      explanation: z.string(),
    }),
  ).min(5).max(10),
});

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) return new Response('Unauthorized', { status: 401 });

  const { id } = await params;
  const bot = await getChatbotById(id);
  if (!bot) return new Response('Not found', { status: 404 });
  if (bot.userId !== session.user.id) return new Response('Forbidden', { status: 403 });

  const files = await getFilesByChatbotId(id);
  const embeddedFiles = files.filter((f) => f.isEmbedded);

  if (embeddedFiles.length === 0) {
    return Response.json({ error: 'No indexed files. Upload and embed course materials first.' }, { status: 400 });
  }

  const file = embeddedFiles[0];
  let contentText = '';

  try {
    const response = await fetch(file.blobUrl);
    const buffer = await response.arrayBuffer();

    if (file.mimeType === 'application/pdf') {
      const pdf = await getDocumentProxy(new Uint8Array(buffer));
      const { text } = await extractText(pdf, { mergePages: true });
      contentText = (Array.isArray(text) ? text.join('\n') : String(text)).slice(0, 8000);
    } else {
      contentText = new TextDecoder().decode(buffer).slice(0, 8000);
    }
  } catch (err) {
    console.error('Failed to fetch file for quiz generation:', err);
    return Response.json({ error: 'Failed to read file content' }, { status: 500 });
  }

  const { object } = await generateObject({
    model: resolveSmallModel(),
    schema: questionSchema as any,
    prompt: `Generate 8 multiple-choice quiz questions based on the following course material.
Each question should have 4 options, exactly one correct answer, and a brief explanation.

Course: ${bot.name}
${bot.description ? `Description: ${bot.description}` : ''}

Material:
${contentText}`,
  });

  return Response.json(object);
}
