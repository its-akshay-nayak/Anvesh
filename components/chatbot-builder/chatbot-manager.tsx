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
import { ExternalLink, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

type Tab = 'sources' | 'files' | 'settings' | 'analytics' | 'conversations' | 'embed' | 'tools';

const TABS: { id: Tab; label: string }[] = [
  { id: 'sources', label: 'Sources' },
  { id: 'files', label: 'Files' },
  { id: 'settings', label: 'Settings' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'conversations', label: 'Conversations' },
  { id: 'embed', label: 'Embed' },
  { id: 'tools', label: 'AI Tools' },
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
        <Link href="/dashboard" className="mt-1 p-1.5 rounded-lg hover:bg-muted transition-colors">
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
            <span>/c/{bot.slug}</span>
            <a
              href={`/c/${bot.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-foreground transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open
            </a>
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b mb-6">
        <div className="flex gap-0 -mb-px">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
            onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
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
    </div>
  );
}
