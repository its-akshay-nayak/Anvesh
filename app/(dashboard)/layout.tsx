import { auth } from '@/app/(auth)/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { GraduationCap, LayoutDashboard, MessageSquare, ChevronRight } from 'lucide-react';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect('/login');

  return (
    <div className="min-h-screen bg-background">
      {/* Top nav */}
      <header className="border-b bg-background/95 backdrop-blur sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center gap-4">
          <Link href="/dashboard" className="flex items-center gap-2 font-semibold text-sm">
            <GraduationCap className="w-5 h-5 text-indigo-500" />
            EduAI Dashboard
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
          <nav className="flex items-center gap-1">
            <Link
              href="/dashboard"
              className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-md hover:bg-muted transition-colors"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              My Chatbots
            </Link>
          </nav>
          <div className="ml-auto">
            <Link
              href="/"
              className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Go to Chat
            </Link>
          </div>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">{children}</main>
    </div>
  );
}
