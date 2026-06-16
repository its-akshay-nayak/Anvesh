import { getChatbotBySlug } from '@/lib/db/queries';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const bot = await getChatbotBySlug(slug);

  if (!bot) return new Response('Not found', { status: 404 });
  if (!bot.isPublic) return new Response('This chatbot is private', { status: 403 });

  // Only return safe public fields — never expose userId or internal data
  return Response.json({
    id: bot.id,
    slug: bot.slug,
    name: bot.name,
    description: bot.description,
    avatarEmoji: bot.avatarEmoji,
    welcomeMessage: bot.welcomeMessage,
    themeColor: bot.themeColor,
    conversationStarters: bot.conversationStarters ?? [],
    modelId: bot.modelId,
  });
}
