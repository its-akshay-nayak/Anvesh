'use client';

import { useEffect, useState } from 'react';
import {
  Database, Server, Key, CheckCircle2, XCircle, FileText,
  RefreshCw, ExternalLink, Zap, Globe, Users, MessageSquare,
  BarChart2,
} from 'lucide-react';

interface TableCount { [table: string]: number }

interface ProviderKey {
  key: string;
  set: boolean;
}

interface Provider {
  id: string;
  name: string;
  logo: string;
  openSource: boolean;
  keys: ProviderKey[];
  available: boolean;
}

interface EmbeddingProviderStatus {
  id: string;
  name: string;
  logo: string;
  description: string;
  free: boolean;
  signupUrl: string;
  dimensions: number;
  active: boolean;
  keySet: boolean;
}

interface Stats {
  counts: TableCount;
  migrations: string[];
  providers: Provider[];
  embeddingStatus: EmbeddingProviderStatus[];
  sysInfo: Record<string, string>;
}

const TABLE_ICONS: Record<string, React.ElementType> = {
  User: Users,
  Chat: MessageSquare,
  ManagedFile: FileText,
  Chatbot: MessageSquare,
  StudentSession: Globe,
  StudentMessage: MessageSquare,
  CrawledSource: Globe,
};

function StatCard({ title, value, icon: Icon, sub }: { title: string; value: number | string; icon: React.ElementType; sub?: string }) {
  return (
    <div className="p-4 rounded-xl border bg-card hover:shadow-sm transition-shadow">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{title}</span>
        <Icon className="w-4 h-4 text-muted-foreground" />
      </div>
      <p className="text-2xl font-bold">{value}</p>
      {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
    </div>
  );
}

function StatusPill({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${ok ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>
      {ok ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
      {label}
    </span>
  );
}

export function AdminDashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetch_ = () => {
    setLoading(true);
    fetch('/api/admin/stats')
      .then((r) => r.json())
      .then((d) => { setStats(d); setLoading(false); })
      .catch(() => { setError('Failed to load admin stats'); setLoading(false); });
  };

  useEffect(() => { fetch_(); }, []);

  if (loading) return (
    <div className="flex items-center justify-center py-24">
      <div className="w-7 h-7 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  if (error || !stats) return (
    <div className="py-16 text-center text-red-500">{error || 'No data'}</div>
  );

  const dbOk = stats.sysInfo.postgresUrl.startsWith('✓');

  return (
    <div className="max-w-5xl mx-auto py-10 px-4 space-y-10">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Server className="w-6 h-6 text-indigo-500" />
            System Admin
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Database health, model providers, migrations, and self-hosting info
          </p>
        </div>
        <button
          type="button"
          onClick={fetch_}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border hover:bg-muted transition-colors text-sm"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* LiteLLM proxy status banner */}
      {stats.sysInfo.litellmProxy?.startsWith('✓') ? (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-green-300 bg-green-50">
          <span className="text-xl">🔁</span>
          <div>
            <p className="text-sm font-semibold text-green-800">LiteLLM Proxy Active</p>
            <p className="text-xs text-green-700">{stats.sysInfo.litellmProxy} — all chat &amp; embedding requests routed through your proxy</p>
          </div>
          <span className="ml-auto inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs bg-green-100 text-green-700 font-medium">
            <Zap className="w-3 h-3" /> Truly Free
          </span>
        </div>
      ) : (
        <div className="flex items-start gap-3 px-4 py-3 rounded-xl border border-amber-200 bg-amber-50">
          <span className="text-xl">🔁</span>
          <div className="flex-1">
            <p className="text-sm font-semibold text-amber-800">LiteLLM Proxy Not Configured</p>
            <p className="text-xs text-amber-700 mt-0.5">
              For truly unlimited free inference, self-host LiteLLM on Railway (free) and set <code className="bg-amber-100 px-0.5 rounded">LITELLM_BASE_URL</code>.
              LiteLLM load-balances across multiple free-tier API keys so you never hit rate limits.
            </p>
          </div>
          <a
            href="https://docs.litellm.ai/docs/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-indigo-600 hover:underline flex-shrink-0 flex items-center gap-0.5"
          >
            Docs <ExternalLink className="w-2.5 h-2.5" />
          </a>
        </div>
      )}

      {/* DB Table Stats */}
      <section>
        <h2 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <Database className="w-4 h-4 text-indigo-500" />
          Database Tables
          <StatusPill ok={dbOk} label={dbOk ? 'Connected' : 'Not connected'} />
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {Object.entries(stats.counts).map(([name, count]) => {
            const Icon = TABLE_ICONS[name] ?? Database;
            return <StatCard key={name} title={name} value={count.toLocaleString()} icon={Icon} sub="rows" />;
          })}
        </div>
        <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            alert('Run `pnpm db:studio` in your terminal to open Drizzle Studio at https://local.drizzle.studio');
          }}
          className="inline-flex items-center gap-1.5 text-sm text-indigo-600 hover:underline"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          Open Drizzle Studio
        </button>
          <span className="text-xs text-muted-foreground">(run <code className="bg-muted px-1 rounded">pnpm db:studio</code> in terminal)</span>
        </div>
      </section>

      {/* System info */}
      <section>
        <h2 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <Server className="w-4 h-4 text-indigo-500" />
          System Info
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {Object.entries(stats.sysInfo).map(([key, val]) => (
            <div key={key} className="flex items-center justify-between px-3 py-2 rounded-lg border text-sm">
              <span className="text-muted-foreground capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}</span>
              <span className={`font-mono text-xs ${val.startsWith('✗') ? 'text-red-500' : val.startsWith('✓') ? 'text-green-600' : ''}`}>{val}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Model Providers */}
      <section>
        <h2 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <Key className="w-4 h-4 text-indigo-500" />
          Model Providers &amp; API Keys
        </h2>
        <div className="space-y-2">
          {stats.providers.map((p) => (
            <div key={p.id} className={`flex items-start gap-3 px-4 py-3 rounded-xl border transition-colors ${p.available ? 'border-green-200 bg-green-50/30' : 'border-border'}`}>
              <span className="text-xl mt-0.5">{p.logo}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold">{p.name}</span>
                  {p.openSource && (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-xs bg-emerald-100 text-emerald-700">
                      <Zap className="w-2.5 h-2.5" /> Open Source
                    </span>
                  )}
                  <StatusPill ok={p.available} label={p.available ? 'Available' : 'Not configured'} />
                </div>
                <div className="flex flex-wrap gap-2 mt-1.5">
                  {p.keys.map((k) => (
                    <span key={k.key} className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded border font-mono ${k.set ? 'border-green-300 text-green-700 bg-green-50' : 'border-amber-300 text-amber-700 bg-amber-50'}`}>
                      {k.set ? <CheckCircle2 className="w-2.5 h-2.5" /> : <XCircle className="w-2.5 h-2.5" />}
                      {k.key}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-3">
          Set environment variables in <code className="bg-muted px-1 rounded">.env.local</code> (development) or your deployment platform to enable providers.
          See <code className="bg-muted px-1 rounded">.env.example</code> for all available keys.
        </p>
      </section>

      {/* Embedding Providers */}
      <section>
        <h2 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <Database className="w-4 h-4 text-indigo-500" />
          Embedding Provider
          <span className="text-xs text-muted-foreground">(used for document indexing &amp; semantic search)</span>
        </h2>
        <div className="space-y-2">
          {(stats.embeddingStatus ?? []).map((p) => (
            <div key={p.id} className={`flex items-start gap-3 px-4 py-3 rounded-xl border transition-colors ${p.active ? 'border-green-200 bg-green-50/30' : 'border-border'}`}>
              <span className="text-xl mt-0.5">{p.logo}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold">{p.name}</span>
                  {p.free && (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-xs bg-emerald-100 text-emerald-700">
                      <Zap className="w-2.5 h-2.5" /> FREE
                    </span>
                  )}
                  {p.active ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">
                      <CheckCircle2 className="w-3 h-3" /> Active
                    </span>
                  ) : (
                    <StatusPill ok={p.keySet} label={p.keySet ? 'Configured' : 'Not configured'} />
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">{p.description}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{p.dimensions}-dimensional vectors</p>
              </div>
              {!p.keySet && (
                <a href={p.signupUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-indigo-600 hover:underline flex-shrink-0">
                  Sign up <ExternalLink className="w-2.5 h-2.5 inline" />
                </a>
              )}
            </div>
          ))}
        </div>
        {!(stats.embeddingStatus ?? []).some((p) => p.active) && (
          <div className="mt-2 p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700 space-y-1">
            <p className="font-semibold flex items-center gap-1"><XCircle className="w-3 h-3" /> No embedding provider configured</p>
            <p>Best options (all free):</p>
            <ul className="list-disc list-inside space-y-0.5 pl-2">
              <li><strong>LITELLM_BASE_URL</strong> — self-hosted proxy, routes to HuggingFace free models</li>
              <li><strong>HF_API_KEY</strong> — HuggingFace free inference API (BAAI/bge-base-en-v1.5)</li>
              <li><strong>JINA_API_KEY</strong> — Jina AI 1M tokens/month free</li>
            </ul>
          </div>
        )}
      </section>

      {/* Migrations */}
      <section>
        <h2 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <BarChart2 className="w-4 h-4 text-indigo-500" />
          Applied Migrations ({stats.migrations.length})
        </h2>
        <div className="rounded-xl border overflow-hidden">
          {stats.migrations.map((m, i) => (
            <div key={m} className={`flex items-center gap-3 px-4 py-2.5 text-sm ${i % 2 === 0 ? 'bg-muted/20' : ''}`}>
              <CheckCircle2 className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />
              <code className="text-xs flex-1">{m}</code>
              <span className="text-xs text-muted-foreground">#{String(i).padStart(4, '0')}</span>
            </div>
          ))}
          {stats.migrations.length === 0 && (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">No migration files found.</p>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-3">
          <div className="p-3 rounded-lg border bg-muted/20 flex-1 min-w-48">
            <p className="text-xs font-semibold mb-1">Run migrations</p>
            <code className="text-xs">pnpm db:migrate</code>
          </div>
          <div className="p-3 rounded-lg border bg-muted/20 flex-1 min-w-48">
            <p className="text-xs font-semibold mb-1">Generate new migration</p>
            <code className="text-xs">pnpm db:generate</code>
          </div>
          <div className="p-3 rounded-lg border bg-muted/20 flex-1 min-w-48">
            <p className="text-xs font-semibold mb-1">Open database GUI</p>
            <code className="text-xs">pnpm db:studio</code>
          </div>
        </div>
      </section>

      {/* Open-source embedding model catalogue */}
      <section>
        <h2 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <Zap className="w-4 h-4 text-emerald-500" />
          Best Open-Source Embedding Models
          <span className="text-xs font-normal text-muted-foreground">(all free via HuggingFace — set HF_API_KEY)</span>
        </h2>
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-xs">
            <thead className="bg-muted/40">
              <tr>
                {['Model', 'Params', 'Dim', 'MRL', 'Context', 'Lang', 'Notes'].map((h) => (
                  <th key={h} className="px-3 py-2 text-left font-semibold text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {[
                {
                  model: 'Qwen/Qwen3-Embedding-0.6B',
                  params: '596M',
                  dim: '1024',
                  mrl: '32–1024',
                  ctx: '32K',
                  lang: '100+',
                  notes: '⭐ Best overall — set VECTOR_DIMENSION=1024',
                  recommended: true,
                },
                {
                  model: 'google/embeddinggemma-300m',
                  params: '303M',
                  dim: '768',
                  mrl: '128–768',
                  ctx: '2K',
                  lang: '100+',
                  notes: 'SOTA under 500M — set VECTOR_DIMENSION=768',
                  recommended: false,
                },
                {
                  model: 'BAAI/bge-m3',
                  params: '570M',
                  dim: '1024',
                  mrl: '—',
                  ctx: '8K',
                  lang: '100+',
                  notes: 'Dense + sparse + colbert in one',
                  recommended: false,
                },
                {
                  model: 'BAAI/bge-base-en-v1.5',
                  params: '109M',
                  dim: '768',
                  mrl: '—',
                  ctx: '512 tok',
                  lang: 'EN',
                  notes: 'Lightest, English only, battle-tested',
                  recommended: false,
                },
              ].map((m) => (
                <tr key={m.model} className={m.recommended ? 'bg-emerald-50/50' : 'hover:bg-muted/20'}>
                  <td className="px-3 py-2 font-mono">
                    <span className="flex items-center gap-1">
                      {m.recommended && <span className="text-emerald-600">★</span>}
                      {m.model}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">{m.params}</td>
                  <td className="px-3 py-2 font-medium">{m.dim}</td>
                  <td className="px-3 py-2 text-muted-foreground">{m.mrl}</td>
                  <td className="px-3 py-2 text-muted-foreground">{m.ctx}</td>
                  <td className="px-3 py-2 text-muted-foreground">{m.lang}</td>
                  <td className="px-3 py-2 text-muted-foreground">{m.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          Set <code className="bg-muted px-1 rounded">HF_EMBEDDING_MODEL</code> and <code className="bg-muted px-1 rounded">VECTOR_DIMENSION</code> to switch models.
          Changing dimensions requires re-running <code className="bg-muted px-1 rounded">pnpm db:init-vector-store</code>.
        </p>
      </section>

      {/* Self-hosting help */}
      <section className="p-5 rounded-xl border bg-gradient-to-br from-indigo-50/50 to-purple-50/50">
        <h2 className="text-sm font-semibold mb-2 flex items-center gap-2">
          <Globe className="w-4 h-4 text-indigo-500" />
          Self-Hosting Guide
        </h2>
        <ul className="space-y-1.5 text-sm text-muted-foreground list-disc list-inside">
          <li>Clone the repo and copy <code className="bg-muted px-1 rounded">.env.example</code> to <code className="bg-muted px-1 rounded">.env.local</code></li>
          <li>Provision a PostgreSQL database with the <code className="bg-muted px-1 rounded">pgvector</code> extension</li>
          <li>Run <code className="bg-muted px-1 rounded">pnpm install && pnpm db:migrate</code> to set up the schema</li>
          <li>Configure at least <code className="bg-muted px-1 rounded">XAI_API_KEY</code> or <code className="bg-muted px-1 rounded">GROQ_API_KEY</code> for chat models</li>
          <li>For free open-source models, set <code className="bg-muted px-1 rounded">GROQ_API_KEY</code> — LLaMA 3 70B runs on Groq's free tier</li>
          <li>For more open-source models, set <code className="bg-muted px-1 rounded">TOGETHER_AI_API_KEY</code> — 200+ models (LLaMA, Mistral, DeepSeek, Qwen…)</li>
          <li>For embeddings, <code className="bg-muted px-1 rounded">OPENAI_API_KEY</code> is required (text-embedding-3-small)</li>
          <li>Deploy to Vercel, Railway, Render, or any Node.js 18+ host</li>
        </ul>
      </section>
    </div>
  );
}
