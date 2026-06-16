import { auth } from '@/app/(auth)/auth';
import { redirect } from 'next/navigation';
import { AdminDashboard } from '@/components/admin/admin-dashboard';

export const metadata = {
  title: 'Admin — EduAI',
};

export default async function AdminPage() {
  const session = await auth();
  if (!session?.user?.id) redirect('/login');

  return <AdminDashboard />;
}
