'use client';

import { signOut, useSession } from 'next-auth/react';
import { GraduationCap, Clock, Mail, LogOut, RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function PendingPage() {
  const { data: session, status, update } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/login');
  }, [status, router]);

  useEffect(() => {
    if (status === 'authenticated' && session?.user?.isApproved) {
      router.replace('/dashboard');
    }
  }, [status, session?.user?.isApproved, router]);

  const handleSignOut = () =>
    signOut({ redirectTo: '/login', redirect: true });

  const handleRefresh = async () => {
    await update();
    router.refresh();
  };

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-6">
      <div className="w-full max-w-md text-center">
        <div className="w-16 h-16 rounded-2xl gradient-teal flex items-center justify-center mx-auto mb-6">
          <GraduationCap className="w-8 h-8 text-background" />
        </div>

        <h1 className="text-2xl font-extrabold mb-3">Account pending approval</h1>
        <p className="text-muted-foreground mb-8 leading-relaxed">
          Your AnveshAI account has been created. An administrator will review and approve your
          account before you can start creating course chatbots.
        </p>

        <div className="bg-card border border-border rounded-2xl p-6 text-left space-y-4 mb-8">
          <div className="flex items-start gap-3">
            <Clock className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold">Typical approval time</p>
              <p className="text-xs text-muted-foreground">Usually within 24 hours on business days.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Mail className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold">You'll be notified</p>
              <p className="text-xs text-muted-foreground">
                Signed in as{' '}
                <span className="text-foreground font-medium">{session?.user?.email}</span>
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors px-3 py-1.5 rounded-lg hover:bg-muted"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Check again
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors px-3 py-1.5 rounded-lg hover:bg-muted"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
