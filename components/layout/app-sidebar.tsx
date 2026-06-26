'use client';

import type { User } from 'next-auth';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  GraduationCap,
  LayoutDashboard,
  Files,
  MessageSquare,
  Settings2,
  PlusIcon,
  ChevronRight,
} from 'lucide-react';

import { SidebarHistory } from '@/components/layout/sidebar-history';
import { SidebarUserNav } from '@/components/layout/sidebar-user-nav';
import { Button } from '@/components/ui/button';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar';
import { useRouter } from 'next/navigation';
import { Tooltip, TooltipContent, TooltipTrigger } from '../ui/tooltip';

const NAV_ITEMS = [
  {
    href: '/dashboard',
    label: 'My Chatbots',
    icon: LayoutDashboard,
  },
  {
    href: '/files',
    label: 'My Files',
    icon: Files,
  },
];

export function AppSidebar({ user }: { user: User | undefined }) {
  const pathname = usePathname();
  const router = useRouter();
  const { setOpenMobile } = useSidebar();

  const isOnChat = !pathname?.startsWith('/dashboard') && !pathname?.startsWith('/files') && !pathname?.startsWith('/admin');

  return (
    <Sidebar className="group-data-[side=left]:border-r-0">
      {/* Brand header */}
      <SidebarHeader>
        <SidebarMenu>
          <div className="flex items-center justify-between px-1 py-1">
            <Link
              href="/dashboard"
              className="flex items-center gap-2 font-bold text-base hover:opacity-80 transition-opacity"
              onClick={() => setOpenMobile(false)}
            >
              <div className="w-7 h-7 rounded-lg gradient-teal flex items-center justify-center flex-shrink-0">
                <GraduationCap className="w-4 h-4 text-background" />
              </div>
              <span>AnveshAI</span>
            </Link>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => {
                    setOpenMobile(false);
                    router.push('/');
                    router.refresh();
                  }}
                >
                  <PlusIcon className="w-4 h-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">New Chat</TooltipContent>
            </Tooltip>
          </div>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {/* Main nav */}
        <SidebarGroup>
          <SidebarGroupLabel>Platform</SidebarGroupLabel>
          <SidebarMenu>
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
              <SidebarMenuItem key={href}>
                <SidebarMenuButton
                  asChild
                  isActive={pathname === href || pathname?.startsWith(`${href}/`)}
                  onClick={() => setOpenMobile(false)}
                >
                  <Link href={href} className="flex items-center gap-2">
                    <Icon className="w-4 h-4" />
                    {label}
                    {pathname?.startsWith(href) && (
                      <ChevronRight className="w-3 h-3 ml-auto text-muted-foreground" />
                    )}
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}

            {/* Personal AI Chat — secondary */}
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                isActive={isOnChat}
                onClick={() => setOpenMobile(false)}
              >
                <Link href="/" className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4" />
                  AI Chat
                  <span className="ml-auto text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded-full font-medium">
                    personal
                  </span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>

        {/* Chat history — only shown when on the chat pages */}
        {isOnChat && <SidebarHistory user={user} />}

        {/* Admin — only for platform admins */}
        {user?.isAdmin && (
          <SidebarGroup className="mt-auto">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  isActive={pathname?.startsWith('/admin')}
                  onClick={() => setOpenMobile(false)}
                >
                  <Link href="/admin" className="flex items-center gap-2 text-muted-foreground">
                    <Settings2 className="w-4 h-4" />
                    System Admin
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter>
        {user && <SidebarUserNav user={user} />}
      </SidebarFooter>
    </Sidebar>
  );
}
