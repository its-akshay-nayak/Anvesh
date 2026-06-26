import { auth } from '@/app/(auth)/auth';
import { getChatbotById, getFilesByChatbotId } from '@/lib/db/queries';
import { resolveSmallModel } from '@/lib/ai/providers';
import { generateObject } from 'ai';
import { z } from 'zod';
import { extractText, getDocumentProxy } from 'unpdf';

const flashcardSchema = z.object({
  flashcards: z.array(
    z.object({
      term: z.string(),
      definition: z.string(),
    }),
  ).min(5).max(20),
});

function toCSV(flashcards: Array<{ term: string; definition: string }>) {
  const rows = [['Term', 'Definition'], ...flashcards.map((f) => [f.term, f.definition])];
  return rows
    .map((r) =>
      r.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','),
    )
    .join('\n');
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) return new Response('Unauthorized', { status: 401 });

  const { id } = await params;
  const bot = await getChatbotById(id);
  if (!bot) return new Response('Not found', { status: 404 });
  if (bot.userId !== session.user.id) return new Response('Forbidden', { status: 403 });

  const { searchParams } = new URL(request.url);
  const format = searchParams.get('format') ?? 'json';

  const files = await getFilesByChatbotId(id);
  const embeddedFiles = files.filter((f) => f.isEmbedded);

  if (embeddedFiles.length === 0) {
    return Response.json({ error: 'No indexed files found.' }, { status: 400 });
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
  } catch {
    return Response.json({ error: 'Failed to read file content' }, { status: 500 });
  }

  const { object } = await generateObject({
    model: resolveSmallModel(),
    schema: flashcardSchema as any,
    prompt: `Generate 15 flashcards (term + definition pairs) from the following course material.
Focus on key concepts, vocabulary, and important facts students should memorize.

Course: ${bot.name}

Material:
${contentText}`,
  });

  const typed = object as { flashcards: Array<{ term: string; definition: string }> };
  if (format === 'csv') {
    const csv = toCSV(typed.flashcards);
    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="${bot.slug}-flashcards.csv"`,
      },
    });
  }

  return Response.json(typed);
}
