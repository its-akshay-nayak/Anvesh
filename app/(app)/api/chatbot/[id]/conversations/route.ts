import { auth } from '@/app/(auth)/auth';
import {
  getChatbotById,
  getStudentSessionsByBotId,
  getStudentMessagesBySessionId,
} from '@/lib/db/queries';

export async function GET(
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
  const limit = Math.min(Number(searchParams.get('limit') ?? 20), 50);
  const offset = Number(searchParams.get('offset') ?? 0);
  const sessionId = searchParams.get('sessionId');

  if (sessionId) {
    const messages = await getStudentMessagesBySessionId(sessionId);
    return Response.json(messages);
  }

  const sessions = await getStudentSessionsByBotId(id, limit, offset);
  return Response.json(sessions);
}
