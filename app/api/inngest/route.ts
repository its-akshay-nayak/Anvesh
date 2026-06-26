import { serve } from 'inngest/next';
import type { NextRequest } from 'next/server';
import { inngest } from '@/src/inngest/client';

export const maxDuration = 10;
export const dynamic = 'force-dynamic';

type InngestRouteHandlers = ReturnType<typeof serve>;

let handlers: InngestRouteHandlers | undefined;

async function getHandlers(): Promise<InngestRouteHandlers> {
  if (handlers) return handlers;

  const [{ embedFileOnUpload }, { analyticsRollup }, { crawlUrlOnRequest }, { embeddingWarmup }] =
    await Promise.all([
      import('@/src/inngest/ingest'),
      import('@/src/inngest/analytics-rollup'),
      import('@/src/inngest/crawler'),
      import('@/src/inngest/embedding-warmup'),
    ]);

  handlers = serve({
    client: inngest,
    functions: [embedFileOnUpload, analyticsRollup, crawlUrlOnRequest, embeddingWarmup],
  });

  return handlers;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<Record<string, string>> },
) {
  return (await getHandlers()).GET(request, context);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<Record<string, string>> },
) {
  return (await getHandlers()).POST(request, context);
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<Record<string, string>> },
) {
  return (await getHandlers()).PUT(request, context);
}
