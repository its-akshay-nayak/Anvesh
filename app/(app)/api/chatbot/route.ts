import { auth } from '@/app/(auth)/auth';
import {
  createChatbot,
  getChatbotsByUserId,
  slugExists,
  getChatbotHealthScore,
} from '@/lib/db/queries';
import { z } from 'zod';

const createSchema = z.object({
  name: z.string().min(1).max(128),
  slug: z
    .string()
    .min(3)
    .max(128)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase letters, numbers, and hyphens only'),
  description: z.string().max(500).optional(),
  avatarEmoji: z.string().max(8).optional(),
  welcomeMessage: z.string().max(1000).optional(),
  systemPrompt: z.string().max(10000).optional(),
  modelId: z.string().optional(),
  themeColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  isPublic: z.boolean().optional(),
  conversationStarters: z.array(z.string().max(200)).max(6).optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response('Unauthorized', { status: 401 });
  }

  const chatbots = await getChatbotsByUserId(session.user.id);

  const chatbotsWithHealth = await Promise.all(
    chatbots.map(async (bot) => ({
      ...bot,
      healthScore: await getChatbotHealthScore(bot.id),
    })),
  );

  return Response.json(chatbotsWithHealth);
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response('Unauthorized', { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response('Invalid JSON', { status: 400 });
  }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ errors: parsed.error.flatten() }, { status: 422 });
  }

  const { slug } = parsed.data;

  if (await slugExists(slug)) {
    return Response.json({ error: 'Slug already taken' }, { status: 409 });
  }

  const created = await createChatbot({
    ...parsed.data,
    userId: session.user.id,
  });

  if (!created) {
    return new Response('Failed to create chatbot', { status: 500 });
  }

  return Response.json(created, { status: 201 });
}
