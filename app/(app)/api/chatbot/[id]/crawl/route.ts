import { auth } from '@/app/(auth)/auth';
import {
  getChatbotById,
  createCrawledSource,
  getCrawledSourcesByChatbotId,
  deleteCrawledSource,
} from '@/lib/db/queries';
import { inngest } from '@/src/inngest/client';
import { z } from 'zod';

const crawlSchema = z.object({
  url: z.string().url('Must be a valid URL'),
  crawlDepth: z.number().int().min(1).max(3).optional().default(1),
  includePatterns: z.array(z.string()).max(10).optional().default([]),
  excludePatterns: z.array(z.string()).max(10).optional().default([]),
});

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

  const sources = await getCrawledSourcesByChatbotId(id);
  return Response.json(sources);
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response('Invalid JSON', { status: 400 });
  }

  const parsed = crawlSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ errors: parsed.error.flatten() }, { status: 422 });
  }

  const { url, crawlDepth, includePatterns, excludePatterns } = parsed.data;

  const source = await createCrawledSource({
    chatbotId: id,
    userId: session.user.id,
    url,
    crawlDepth,
  });

  if (!source) {
    return new Response('Failed to create crawled source', { status: 500 });
  }

  // Trigger background crawl job
  await inngest.send({
    name: 'crawl/url.requested',
    data: {
      crawledSourceId: source.id,
      chatbotId: id,
      userId: session.user.id,
      url,
      crawlDepth,
      includePatterns,
      excludePatterns,
    },
  });

  return Response.json(source, { status: 201 });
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
  const sourceId = searchParams.get('sourceId');
  if (!sourceId) return new Response('sourceId required', { status: 400 });

  await deleteCrawledSource(sourceId);
  return new Response(null, { status: 204 });
}
