import { auth } from '@/app/(auth)/auth';
import { redirect } from 'next/navigation';
import { AdminDashboard } from '@/components/admin/admin-dashboard';
import { UserManagement } from '@/components/admin/user-management';
import { getUser } from '@/lib/db/queries';

export const metadata = {
  title: 'Admin — AnveshAI',
};

export default async function AdminPage() {
  const session = await auth();
  if (!session?.user?.id) redirect('/login');

  if (session.user.email) {
    const [dbUser] = await getUser(session.user.email);
    if (!dbUser?.isAdmin) redirect('/dashboard');
  }

  return (
    <div className="space-y-12">
      <div>
        <h1 className="text-2xl font-bold mb-1">System Admin</h1>
        <p className="text-sm text-muted-foreground">Manage users, providers, and system health</p>
      </div>

      <section>
        <UserManagement />
      </section>

      <section>
        <AdminDashboard />
      </section>
    </div>
  );
}
