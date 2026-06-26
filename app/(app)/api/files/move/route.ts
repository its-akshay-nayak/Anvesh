import { NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/app/(auth)/auth';
import { moveFileToFolder } from '@/lib/db/queries';

const moveSchema = z.object({
  fileId: z.string().uuid(),
  folderId: z.string().uuid().nullable(),
});

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const body = await request.json();
  const parsed = moveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { errors: parsed.error.flatten() },
      { status: 422 },
    );
  }
  const ok = await moveFileToFolder(
    parsed.data.fileId,
    session.user.id,
    parsed.data.folderId,
  );
  if (!ok) {
    return NextResponse.json({ error: 'Failed to move file' }, { status: 500 });
  }
  return NextResponse.json({ success: true });
}
