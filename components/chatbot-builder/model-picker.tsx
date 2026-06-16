'use client';

import { useState } from 'react';
import { providerGroups, chatModels, type ChatModel, type ModelProvider, type ProviderGroup } from '@/lib/ai/models';
import { Check, ChevronDown, ExternalLink, Zap, Lock } from 'lucide-react';

interface Props {
  value: string;
  onChange: (modelId: string) => void;
  /** When true, only show models available in the current environment */
  runtimeFilter?: boolean;
  /** Optional override: inject available model IDs from a server action */
  availableIds?: string[];
}

const PROVIDER_BG: Record<ModelProvider, string> = {
  xai: 'from-purple-500/10 to-indigo-500/10 border-purple-200',
  openai: 'from-green-500/10 to-emerald-500/10 border-green-200',
  groq: 'from-orange-500/10 to-amber-500/10 border-orange-200',
  together: 'from-cyan-500/10 to-teal-500/10 border-cyan-200',
  openrouter: 'from-violet-500/10 to-purple-500/10 border-violet-200',
  anthropic: 'from-rose-500/10 to-pink-500/10 border-rose-200',
  google: 'from-blue-500/10 to-sky-500/10 border-blue-200',
};

const PROVIDER_BADGE: Record<ModelProvider, string> = {
  xai: 'bg-purple-100 text-purple-700',
  openai: 'bg-green-100 text-green-700',
  groq: 'bg-orange-100 text-orange-700',
  together: 'bg-cyan-100 text-cyan-700',
  openrouter: 'bg-violet-100 text-violet-700',
  anthropic: 'bg-rose-100 text-rose-700',
  google: 'bg-blue-100 text-blue-700',
};

function ContextBadge({ tokens }: { tokens?: number }) {
  if (!tokens) return null;
  const label =
    tokens >= 1_000_000
      ? `${(tokens / 1_000_000).toFixed(1)}M ctx`
      : `${Math.round(tokens / 1024)}K ctx`;
  return <span className="text-xs text-muted-foreground">{label}</span>;
}

export function ModelPicker({ value, onChange, availableIds }: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedProvider, setSelectedProvider] = useState<ModelProvider | 'all'>('all');

  const currentModel = chatModels.find((m) => m.id === value) ?? chatModels[0];

  const filtered = chatModels.filter((m) => {
    const matchesSearch =
      !search ||
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.modelId.toLowerCase().includes(search.toLowerCase()) ||
      m.description.toLowerCase().includes(search.toLowerCase());
    const matchesProvider = selectedProvider === 'all' || m.provider === selectedProvider;
    return matchesSearch && matchesProvider;
  });

  const grouped = providerGroups.map((g) => ({
    ...g,
    models: filtered.filter((m) => m.provider === g.id),
  })).filter((g) => g.models.length > 0);

  const isAvailable = (m: ChatModel) => !availableIds || availableIds.includes(m.id);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border hover:border-indigo-400 bg-background transition-colors text-left"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-lg flex-shrink-0">{providerGroups.find((p) => p.id === currentModel.provider)?.logo}</span>
          <div className="min-w-0">
            <p className="text-sm font-medium truncate">{currentModel.name}</p>
            <p className="text-xs text-muted-foreground truncate">{currentModel.description}</p>
          </div>
        </div>
        <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />
      </button>
    );
  }

  return (
    <div className="rounded-xl border shadow-lg overflow-hidden bg-background">
      {/* Search & filter */}
      <div className="p-3 border-b space-y-2">
        <input
          autoFocus
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search models…"
          className="w-full px-3 py-2 rounded-lg border bg-muted/30 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <div className="flex gap-1 flex-wrap">
          <button
            type="button"
            onClick={() => setSelectedProvider('all')}
            className={`px-2 py-0.5 rounded-full text-xs border transition-colors ${selectedProvider === 'all' ? 'bg-indigo-600 text-white border-indigo-600' : 'hover:border-indigo-300'}`}
          >
            All
          </button>
          {providerGroups.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedProvider(p.id)}
              className={`px-2 py-0.5 rounded-full text-xs border transition-colors ${selectedProvider === p.id ? 'bg-indigo-600 text-white border-indigo-600' : 'hover:border-indigo-300'}`}
            >
              {p.logo} {p.name.split(' ')[0]}
            </button>
          ))}
        </div>
      </div>

      {/* Model list */}
      <div className="max-h-80 overflow-y-auto divide-y">
        {grouped.map((group) => (
          <div key={group.id}>
            <div className={`px-3 py-1.5 text-xs font-semibold text-muted-foreground bg-gradient-to-r ${PROVIDER_BG[group.id]} flex items-center gap-1.5`}>
              <span>{group.logo}</span>
              {group.name}
              {group.openSource && (
                <span className="ml-auto inline-flex items-center gap-0.5 text-green-600">
                  <Zap className="w-2.5 h-2.5" /> Open Source
                </span>
              )}
            </div>
            {group.models.map((model) => {
              const available = isAvailable(model);
              const selected = model.id === value;
              return (
                <button
                  key={model.id}
                  type="button"
                  disabled={!available}
                  onClick={() => {
                    if (available) {
                      onChange(model.id);
                      setOpen(false);
                    }
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors ${
                    selected
                      ? 'bg-indigo-50 border-l-2 border-l-indigo-500'
                      : available
                      ? 'hover:bg-muted/50'
                      : 'opacity-40 cursor-not-allowed'
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-medium">{model.name}</span>
                      <span className={`px-1.5 py-0.5 rounded text-xs ${PROVIDER_BADGE[model.provider]}`}>
                        {model.provider}
                      </span>
                      <ContextBadge tokens={model.contextWindow} />
                      {!available && (
                        <span className="inline-flex items-center gap-0.5 text-xs text-amber-600">
                          <Lock className="w-2.5 h-2.5" /> env not set
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">{model.description}</p>
                  </div>
                  {selected && <Check className="w-4 h-4 text-indigo-600 flex-shrink-0" />}
                  {model.openSourceModel && (
                    <Zap className="w-3 h-3 text-emerald-500 flex-shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        ))}
        {grouped.length === 0 && (
          <div className="py-8 text-center text-sm text-muted-foreground">No models match your search.</div>
        )}
      </div>

      {/* Footer */}
      <div className="px-3 py-2.5 border-t bg-muted/20 space-y-1.5">
        <p className="text-xs text-muted-foreground flex items-center gap-1">
          <Lock className="w-3 h-3" /> Set environment variables to unlock providers
        </p>
        <div className="flex flex-wrap gap-2">
          {providerGroups.filter((p: ProviderGroup) => p.openSource).map((p: ProviderGroup) => (
            <a
              key={p.id}
              href={p.signupUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:underline"
            >
              {p.logo} {p.name.split(' ')[0]} <ExternalLink className="w-2.5 h-2.5" />
            </a>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          💡 <strong>Free tier:</strong> Groq (LLaMA 3) + Google Gemini Flash are both free to start
        </p>
      </div>

      {/* Close on outside click */}
      <button type="button" aria-label="Close model picker" className="absolute inset-0 -z-10 cursor-default" onClick={() => setOpen(false)} />
    </div>
  );
}
