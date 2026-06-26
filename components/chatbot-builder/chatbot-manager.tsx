'use client';

import { useState } from 'react';
import type { DBChatbot, DBManagedFileType } from '@/lib/db/schema';
import { FilesTab } from './tabs/files-tab';
import { SourcesTab } from './tabs/sources-tab';
import { SettingsTab } from './tabs/settings-tab';
import { AnalyticsTab } from './tabs/analytics-tab';
import { ConversationsTab } from './tabs/conversations-tab';
import { EmbedTab } from './tabs/embed-tab';
import { ToolsTab } from './tabs/tools-tab';
import { EvaluateTab } from './tabs/evaluate-tab';
import { CopyPublicLinkButton } from './copy-public-link-button';
import { ArrowLeft, Zap } from 'lucide-react';
import Link from 'next/link';

type Tab = 'sources' | 'files' | 'settings' | 'analytics' | 'conversations' | 'embed' | 'tools' | 'evaluate';

const TABS: { id: Tab; label: string; highlight?: boolean }[] = [
  { id: 'sources', label: 'Sources' },
  { id: 'files', label: 'Files' },
  { id: 'settings', label: 'Settings' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'conversations', label: 'Conversations' },
  { id: 'embed', label: 'Embed' },
  { id: 'tools', label: 'AI Tools' },
  { id: 'evaluate', label: 'Evaluate', highlight: true },
];

interface Props {
  bot: DBChatbot;
  allFiles: DBManagedFileType[];
  initialTab: string;
}

export function ChatbotManager({ bot, allFiles, initialTab }: Props) {
  const [activeTab, setActiveTab] = useState<Tab>((initialTab as Tab) ?? 'files');

  return (
    <div>
      {/* Header */}
      <div className="flex items-start gap-4 mb-6">
        <Link href={`/dashboard/chatbot/${bot.id}`} className="mt-1 p-1.5 rounded-lg hover:bg-muted transition-colors">
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-2xl">{bot.avatarEmoji}</span>
            <h1 className="text-2xl font-bold">{bot.name}</h1>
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
          <p className="text-muted-foreground text-sm mt-1 flex items-center gap-2">
            <span className="font-mono text-xs">/c/{bot.slug}</span>
            {bot.isPublic && (
              <CopyPublicLinkButton
                slug={bot.slug}
                className="w-7 h-7 border-0 hover:bg-muted/80"
                title="Copy public link"
              />
            )}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b mb-6">
        <div className="flex gap-0 -mb-px overflow-x-auto">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                activeTab === tab.id
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab.highlight && <Zap className="w-3 h-3 text-amber-400" />}
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab content */}
      {activeTab === 'sources' && <SourcesTab bot={bot} allFiles={allFiles} />}
      {activeTab === 'files' && <FilesTab bot={bot} allFiles={allFiles} />}
      {activeTab === 'settings' && <SettingsTab bot={bot} />}
      {activeTab === 'analytics' && <AnalyticsTab botId={bot.id} />}
      {activeTab === 'conversations' && <ConversationsTab botId={bot.id} />}
      {activeTab === 'embed' && <EmbedTab bot={bot} />}
      {activeTab === 'tools' && <ToolsTab bot={bot} />}
      {activeTab === 'evaluate' && <EvaluateTab bot={bot} />}
    </div>
  );
}
