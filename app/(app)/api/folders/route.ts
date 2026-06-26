import { NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/app/(auth)/auth';
import {
  getFoldersByUserId,
  createFolder,
  renameFolder,
  deleteFolder,
} from '@/lib/db/queries';

const createSchema = z.object({
  name: z.string().min(1).max(128),
  color: z.string().optional(),
});

const updateSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(128),
});

const deleteSchema = z.object({
  id: z.string().uuid(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const folders = await getFoldersByUserId(session.user.id);
  return NextResponse.json(folders);
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const body = await request.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { errors: parsed.error.flatten() },
      { status: 422 },
    );
  }
  const folder = await createFolder(
    session.user.id,
    parsed.data.name,
    parsed.data.color,
  );
  if (!folder) {
    return NextResponse.json(
      { error: 'Failed to create folder' },
      { status: 500 },
    );
  }
  return NextResponse.json(folder, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const body = await request.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { errors: parsed.error.flatten() },
      { status: 422 },
    );
  }
  const folder = await renameFolder(
    parsed.data.id,
    session.user.id,
    parsed.data.name,
  );
  if (!folder) {
    return NextResponse.json(
      { error: 'Folder not found or unauthorized' },
      { status: 404 },
    );
  }
  return NextResponse.json(folder);
}

export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const body = await request.json();
  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { errors: parsed.error.flatten() },
      { status: 422 },
    );
  }
  const ok = await deleteFolder(parsed.data.id, session.user.id);
  if (!ok) {
    return NextResponse.json(
      { error: 'Folder not found or unauthorized' },
      { status: 404 },
    );
  }
  return NextResponse.json({ success: true });
}
