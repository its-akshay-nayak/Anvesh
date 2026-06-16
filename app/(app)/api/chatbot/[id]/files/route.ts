import { auth } from '@/app/(auth)/auth';
import {
  getChatbotById,
  getFilesByChatbotId,
  linkFileToChatbot,
  unlinkFileFromChatbot,
  getManagedFileById,
} from '@/lib/db/queries';
import { z } from 'zod';

export async function GET(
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
  return Response.json(files);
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

  const body = z.object({ fileId: z.string().uuid() }).safeParse(await request.json().catch(() => ({})));
  if (!body.success) return Response.json({ error: 'Invalid body' }, { status: 400 });

  const file = await getManagedFileById(body.data.fileId);
  if (!file) return new Response('File not found', { status: 404 });
  if (file.userId !== session.user.id) return new Response('Forbidden', { status: 403 });

  await linkFileToChatbot(id, body.data.fileId);
  return new Response(null, { status: 204 });
}

export async function DELETE(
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
  const fileId = searchParams.get('fileId');
  if (!fileId) return new Response('fileId required', { status: 400 });

  await unlinkFileFromChatbot(id, fileId);
  return new Response(null, { status: 204 });
}
