import { auth } from '@/app/(auth)/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { GraduationCap, LayoutDashboard, Files, Settings2, ChevronRight } from 'lucide-react';
import { DashboardUserMenu } from '@/components/layout/dashboard-user-menu';
import { countPendingUsers, getUser } from '@/lib/db/queries';

const NAV = [
  { href: '/dashboard', label: 'Chatbots', icon: LayoutDashboard },
  { href: '/files', label: 'Files', icon: Files },
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect('/login?callbackUrl=/dashboard');

  if (session.user.type === 'guest') {
    redirect('/login?callbackUrl=/dashboard');
  }

  if (session.user.email) {
    const [dbUser] = await getUser(session.user.email);
    if (dbUser && !dbUser.isApproved && !dbUser.isAdmin) {
      redirect('/pending');
    }
  }

  const [dbUser] = session.user.email ? await getUser(session.user.email) : [];
  const isAdmin = Boolean(dbUser?.isAdmin);
  const pendingCount = isAdmin ? await countPendingUsers() : 0;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/60 bg-background/90 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center gap-6">
          <Link href="/dashboard" className="flex items-center gap-2 font-bold text-sm shrink-0">
            <div className="w-7 h-7 rounded-lg gradient-teal flex items-center justify-center">
              <GraduationCap className="w-4 h-4 text-background" />
            </div>
            AnveshAI
          </Link>

          <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />

          <nav className="flex items-center gap-1">
            {NAV.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors font-medium"
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            {isAdmin && (
              <Link
                href="/admin"
                className="relative flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors px-3 py-1.5 rounded-lg hover:bg-secondary border border-transparent hover:border-border"
              >
                <Settings2 className="w-3.5 h-3.5" />
                System
                {pendingCount > 0 && (
                  <span className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white">
                    {pendingCount}
                  </span>
                )}
              </Link>
            )}
            {isAdmin && <div className="w-px h-4 bg-border" />}
            <DashboardUserMenu email={session.user.email ?? 'User'} />
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">{children}</main>
    </div>
  );
}
