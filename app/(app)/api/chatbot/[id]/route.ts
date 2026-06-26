import { auth } from '@/app/(auth)/auth';
import {
  getChatbotById,
  updateChatbot,
  deleteChatbot,
  slugExists,
} from '@/lib/db/queries';
import { z } from 'zod';

const updateSchema = z.object({
  name: z.string().min(1).max(128).optional(),
  slug: z
    .string()
    .min(3)
    .max(128)
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  description: z.string().max(500).optional().nullable(),
  avatarEmoji: z.string().max(8).optional(),
  welcomeMessage: z.string().max(1000).optional(),
  systemPrompt: z.string().max(10000).optional().nullable(),
  modelId: z.string().optional(),
  themeColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  isPublic: z.boolean().optional(),
  conversationStarters: z.array(z.string().max(200)).max(6).optional(),
  maxContextTokens: z.number().int().min(0).max(16000).optional(),
  /** 0–100 integer (divide by 100 before sending to LLM) */
  temperature: z.number().int().min(0).max(100).optional(),
  /** 0 = provider default */
  maxTokens: z.number().int().min(0).max(8192).optional(),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response('Unauthorized', { status: 401 });
  }

  const { id } = await params;
  const bot = await getChatbotById(id);

  if (!bot) return new Response('Not found', { status: 404 });
  if (bot.userId !== session.user.id) return new Response('Forbidden', { status: 403 });

  return Response.json(bot);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response('Unauthorized', { status: 401 });
  }

  const { id } = await params;
  const bot = await getChatbotById(id);

  if (!bot) return new Response('Not found', { status: 404 });
  if (bot.userId !== session.user.id) return new Response('Forbidden', { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response('Invalid JSON', { status: 400 });
  }

  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ errors: parsed.error.flatten() }, { status: 422 });
  }

  if (parsed.data.slug && parsed.data.slug !== bot.slug) {
    if (await slugExists(parsed.data.slug, id)) {
      return Response.json({ error: 'Slug already taken' }, { status: 409 });
    }
  }

  const updated = await updateChatbot(id, parsed.data as Parameters<typeof updateChatbot>[1]);
  return Response.json(updated);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response('Unauthorized', { status: 401 });
  }

  const { id } = await params;
  const bot = await getChatbotById(id);

  if (!bot) return new Response('Not found', { status: 404 });
  if (bot.userId !== session.user.id) return new Response('Forbidden', { status: 403 });

  await deleteChatbot(id);
  return new Response(null, { status: 204 });
}
