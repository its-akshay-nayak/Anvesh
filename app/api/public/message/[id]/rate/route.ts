import { rateStudentMessage } from '@/lib/db/queries';
import { z } from 'zod';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = z
    .object({ isHelpful: z.boolean() })
    .safeParse(await request.json().catch(() => ({})));

  if (!body.success) return Response.json({ error: 'Invalid body' }, { status: 400 });

  const ok = await rateStudentMessage(id, body.data.isHelpful);
  if (!ok) return new Response('Failed to rate message', { status: 500 });

  return new Response(null, { status: 204 });
}
