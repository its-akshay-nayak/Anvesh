'use client';

import Link from 'next/link';
import type { DBChatbot } from '@/lib/db/schema';
import { PublicChatUI } from '@/components/public-chat/public-chat-ui';
import { CopyPublicLinkButton } from './copy-public-link-button';
import {
  ArrowLeft,
  Settings,
  BarChart3,
  ExternalLink,
  Lock,
} from 'lucide-react';

interface Props {
  bot: DBChatbot;
}

export function ChatbotDashboard({ bot }: Props) {
  return (
    <div className="flex flex-col gap-4 -my-2">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/dashboard"
            className="p-1.5 rounded-lg hover:bg-muted transition-colors shrink-0"
            title="All chatbots"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center text-xl shrink-0"
            style={{
              background: `${bot.themeColor}18`,
              border: `1.5px solid ${bot.themeColor}30`,
            }}
          >
            {bot.avatarEmoji}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-bold truncate">{bot.name}</h1>
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                  bot.isPublic
                    ? 'bg-green-100 text-green-700'
                    : 'bg-gray-100 text-gray-600'
                }`}
              >
                {bot.isPublic ? 'Public' : 'Private'}
              </span>
            </div>
            <p className="text-xs text-muted-foreground font-mono truncate">
              /c/{bot.slug}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {bot.isPublic && (
            <>
              <CopyPublicLinkButton
                slug={bot.slug}
                className="w-9 h-9 bg-card"
                title="Copy public link"
              />
              <Link
                href={`/c/${bot.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg border bg-card hover:bg-muted transition-colors"
                title="Open public page in new tab"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </>
          )}
          <Link
            href={`/dashboard/chatbot/${bot.id}/manage?tab=analytics`}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg border bg-card hover:bg-muted transition-colors"
            title="Analytics"
          >
            <BarChart3 className="w-3.5 h-3.5" />
          </Link>
          <Link
            href={`/dashboard/chatbot/${bot.id}/manage`}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-muted hover:bg-muted/80 text-sm font-medium transition-colors"
          >
            <Settings className="w-3.5 h-3.5" />
            Manage
          </Link>
        </div>
      </div>

      {/* Embedded chat — fitted within dashboard layout */}
      <div className="rounded-2xl border overflow-hidden shadow-sm h-[calc(100vh-11rem)] min-h-[420px]">
        {bot.isPublic ? (
          <PublicChatUI
            slug={bot.slug}
            name={bot.name}
            description={bot.description ?? ''}
            avatarEmoji={bot.avatarEmoji}
            welcomeMessage={bot.welcomeMessage}
            themeColor={bot.themeColor}
            conversationStarters={bot.conversationStarters ?? []}
            isEmbed
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-4 bg-muted/30 px-6 text-center">
            <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center">
              <Lock className="w-6 h-6 text-muted-foreground" />
            </div>
            <div>
              <p className="font-semibold">This chatbot is private</p>
              <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                Publish it in Settings to preview the chat here and share with students.
              </p>
            </div>
            <Link
              href={`/dashboard/chatbot/${bot.id}/manage?tab=settings`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity"
            >
              <Settings className="w-3.5 h-3.5" />
              Open Settings
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
