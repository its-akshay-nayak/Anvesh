'use client';

import { LogOut, Moon, Sun } from 'lucide-react';
import { signOut } from 'next-auth/react';
import { useTheme } from 'next-themes';
import { useState } from 'react';
import { cn } from '@/lib/utils';

export function DashboardUserMenu({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  const { theme, setTheme } = useTheme();
  const initial = email?.[0]?.toUpperCase() ?? 'U';

  return (
    <div className="relative">
      {/* Avatar trigger */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'w-7 h-7 rounded-full gradient-teal flex items-center justify-center',
          'text-background text-xs font-bold uppercase cursor-pointer',
          'ring-2 ring-transparent hover:ring-teal-400/50 transition-all',
          open && 'ring-teal-400/70',
        )}
        aria-label="User menu"
      >
        {initial}
      </button>

      {/* Dropdown */}
      {open && (
        <>
          <button
            type="button"
            aria-label="Close menu"
            className="fixed inset-0 z-40 cursor-default bg-transparent"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 top-full mt-2 z-50 w-56 rounded-xl border border-border bg-popover shadow-xl overflow-hidden">
            {/* User info */}
            <div className="px-3 py-3 border-b border-border bg-muted/30">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full gradient-teal flex items-center justify-center text-background text-sm font-bold shrink-0">
                  {initial}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">{email}</p>
                  <p className="text-[11px] text-muted-foreground">Logged in</p>
                </div>
              </div>
            </div>

            {/* Theme */}
            <button
              type="button"
              onClick={() => { setTheme(theme === 'dark' ? 'light' : 'dark'); setOpen(false); }}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm hover:bg-accent transition-colors"
            >
              {theme === 'dark'
                ? <Sun className="h-4 w-4 shrink-0" />
                : <Moon className="h-4 w-4 shrink-0" />}
              {theme === 'dark' ? 'Light mode' : 'Dark mode'}
            </button>

            <div className="h-px bg-border mx-2" />

            {/* Sign out */}
            <button
              type="button"
              onClick={() => { setOpen(false); signOut({ redirectTo: '/login' }); }}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-destructive hover:bg-destructive/10 transition-colors"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              Sign out
            </button>
          </div>
        </>
      )}
    </div>
  );
}
