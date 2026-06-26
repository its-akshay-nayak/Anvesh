import { auth } from '@/app/(auth)/auth';
import { getRealUsers, approveUser, rejectUser, setUserAdmin, getUser } from '@/lib/db/queries';
import { z } from 'zod';

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.email) return null;
  const [me] = await getUser(session.user.email);
  if (!me?.isAdmin) return null;
  return session;
}

export async function GET() {
  const session = await requireAdmin();
  if (!session) return new Response('Forbidden', { status: 403 });
  const users = await getRealUsers();
  return Response.json(users.map((u) => ({
    id: u.id,
    email: u.email,
    name: u.name,
    institution: u.institution,
    role: u.role,
    isApproved: u.isApproved,
    isAdmin: u.isAdmin,
  })));
}

const actionSchema = z.object({
  userId: z.string().uuid(),
  action: z.enum(['approve', 'reject', 'make_admin', 'remove_admin']),
});

export async function POST(request: Request) {
  const session = await requireAdmin();
  if (!session) return new Response('Forbidden', { status: 403 });

  const body = await request.json();
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: 'Invalid' }, { status: 422 });

  const { userId, action } = parsed.data;

  switch (action) {
    case 'approve':
      await approveUser(userId);
      break;
    case 'reject':
      await rejectUser(userId);
      break;
    case 'make_admin':
      await setUserAdmin(userId, true);
      break;
    case 'remove_admin':
      await setUserAdmin(userId, false);
      break;
  }

  return Response.json({ ok: true });
}
