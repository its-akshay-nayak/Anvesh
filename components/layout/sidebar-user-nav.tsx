'use client';

import { LogOut, Moon, Sun, User } from 'lucide-react';
import Image from 'next/image';
import type { User as NextAuthUser } from 'next-auth';
import { signOut } from 'next-auth/react';
import { useTheme } from 'next-themes';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { cn } from '@/lib/utils';

export function SidebarUserNav({ user }: { user: NextAuthUser }) {
  const router = useRouter();
  const { setTheme, theme } = useTheme();
  const [open, setOpen] = useState(false);

  const isDark = theme === 'dark';

  return (
    <div className="relative px-2 pb-2">
      {/* Profile trigger button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors',
          'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
          open && 'bg-sidebar-accent text-sidebar-accent-foreground',
        )}
      >
        <Image
          src={`https://avatar.vercel.sh/${user.email}`}
          alt={user.email ?? 'User Avatar'}
          width={28}
          height={28}
          className="rounded-full shrink-0"
        />
        <span className="flex-1 truncate text-left font-medium text-xs">
          {user.email}
        </span>
        <User className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>

      {/* Dropdown panel — renders above the button */}
      {open && (
        <>
          {/* Backdrop to close on outside click */}
          <button
            type="button"
            aria-label="Close menu"
            className="fixed inset-0 z-40 cursor-default bg-transparent"
            onClick={() => setOpen(false)}
          />

          <div className="absolute bottom-full left-0 right-0 mb-1 z-50 rounded-lg border border-border bg-popover shadow-lg overflow-hidden">
            {/* User info header */}
            <div className="flex items-center gap-2 px-3 py-2.5 border-b border-border bg-muted/30">
              <Image
                src={`https://avatar.vercel.sh/${user.email}`}
                alt={user.email ?? 'User Avatar'}
                width={32}
                height={32}
                className="rounded-full shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold truncate">{user.name ?? 'User'}</p>
                <p className="text-[11px] text-muted-foreground truncate">{user.email}</p>
              </div>
            </div>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={() => { setTheme(isDark ? 'light' : 'dark'); setOpen(false); }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-accent hover:text-accent-foreground transition-colors"
            >
              {isDark ? (
                <Sun className="h-4 w-4 shrink-0" />
              ) : (
                <Moon className="h-4 w-4 shrink-0" />
              )}
              {isDark ? 'Light mode' : 'Dark mode'}
            </button>

            <div className="h-px bg-border mx-2" />

            {/* Sign out */}
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                signOut({ redirectTo: '/login' });
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-destructive hover:bg-destructive/10 transition-colors"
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
