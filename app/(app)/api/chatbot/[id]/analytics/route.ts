import { auth } from '@/app/(auth)/auth';
import {
  getChatbotById,
  getChatbotAnalytics,
  getKnowledgeGapsByBotId,
  getChatbotHealthScore,
  getStudentSessionsByBotId,
} from '@/lib/db/queries';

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

  const [analytics, knowledgeGaps, healthScore, recentSessions] = await Promise.all([
    getChatbotAnalytics(id),
    getKnowledgeGapsByBotId(id, 20),
    getChatbotHealthScore(id),
    getStudentSessionsByBotId(id, 5),
  ]);

  return Response.json({
    ...analytics,
    knowledgeGaps: knowledgeGaps.map((m) => m.content),
    healthScore,
    recentSessions,
  });
}
