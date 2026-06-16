'use client';

import { useEffect, useState } from 'react';
import type { DBChatbot, DBManagedFileType, DBCrawledSource } from '@/lib/db/schema';
import {
  Globe, FileText, Plus, Trash2, CheckCircle2, Clock,
  AlertCircle, Loader2, RefreshCw, ChevronDown, ChevronUp,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface Props {
  bot: DBChatbot;
  allFiles: DBManagedFileType[];
}

type CrawlDepth = 1 | 2 | 3;

const STATUS_STYLES: Record<string, { cls: string; icon: React.ElementType; label: string }> = {
  pending: { cls: 'text-muted-foreground', icon: Clock, label: 'Pending' },
  crawling: { cls: 'text-blue-500', icon: Loader2, label: 'Crawling…' },
  embedded: { cls: 'text-green-600', icon: CheckCircle2, label: 'Indexed' },
  error: { cls: 'text-red-500', icon: AlertCircle, label: 'Error' },
};

function CrawledRow({
  source,
  onDelete,
}: {
  source: DBCrawledSource;
  onDelete: (id: string) => void;
}) {
  const s = STATUS_STYLES[source.status] ?? STATUS_STYLES.pending;
  const Icon = s.icon;
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="px-4 py-3 rounded-lg border hover:bg-muted/30 transition-colors">
      <div className="flex items-start gap-3">
        <Globe className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">
            {source.title ?? source.url}
          </p>
          <div className="flex items-center flex-wrap gap-2 mt-0.5">
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-muted-foreground hover:underline truncate max-w-xs"
            >
              {source.url}
            </a>
            <span className={`inline-flex items-center gap-1 text-xs ${s.cls}`}>
              <Icon className={`w-3 h-3 ${source.status === 'crawling' ? 'animate-spin' : ''}`} />
              {s.label}
              {source.status === 'embedded' && source.pageCount > 0 && (
                <> · {source.pageCount} page{source.pageCount !== 1 ? 's' : ''}</>
              )}
            </span>
            <span className="text-xs text-muted-foreground">
              {formatDistanceToNow(new Date(source.submittedAt), { addSuffix: true })}
            </span>
          </div>
          {source.status === 'error' && source.errorMessage && (
            <p className="text-xs text-red-500 mt-1">{source.errorMessage}</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => onDelete(source.id)}
          className="p-1.5 rounded-lg text-muted-foreground hover:text-red-500 hover:bg-red-50 transition-colors flex-shrink-0"
          title="Remove source"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

function FileRow({
  file,
  linked,
  onToggle,
  toggling,
}: {
  file: DBManagedFileType;
  linked: boolean;
  onToggle: () => void;
  toggling: boolean;
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3 rounded-lg border hover:bg-muted/30 transition-colors">
      <FileText className="w-4 h-4 text-muted-foreground flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{file.name}</p>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-xs text-muted-foreground">
            {formatDistanceToNow(new Date(file.uploadedAt), { addSuffix: true })}
          </span>
          {file.isEmbedded ? (
            <span className="inline-flex items-center gap-1 text-xs text-green-600">
              <CheckCircle2 className="w-3 h-3" /> Indexed
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs text-amber-600">
              <Clock className="w-3 h-3" /> Indexing…
            </span>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={onToggle}
        disabled={toggling}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 flex-shrink-0 ${
          linked
            ? 'bg-red-50 text-red-600 border border-red-200 hover:bg-red-100'
            : 'bg-indigo-50 text-indigo-600 border border-indigo-200 hover:bg-indigo-100'
        }`}
      >
        {linked ? <><Trash2 className="w-3 h-3" /> Remove</> : <><Plus className="w-3 h-3" /> Add</>}
      </button>
    </div>
  );
}

export function SourcesTab({ bot, allFiles }: Props) {
  const [linkedFileIds, setLinkedFileIds] = useState<Set<string>>(new Set());
  const [crawledSources, setCrawledSources] = useState<DBCrawledSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState<string | null>(null);
  const [showAddUrl, setShowAddUrl] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [crawlDepth, setCrawlDepth] = useState<CrawlDepth>(1);
  const [crawlSubmitting, setCrawlSubmitting] = useState(false);
  const [crawlError, setCrawlError] = useState('');
  const [showUnlinked, setShowUnlinked] = useState(false);

  const fetchData = async () => {
    const [filesRes, crawlRes] = await Promise.all([
      fetch(`/api/chatbot/${bot.id}/files`),
      fetch(`/api/chatbot/${bot.id}/crawl`),
    ]);
    const files: DBManagedFileType[] = await filesRes.json();
    const crawled: DBCrawledSource[] = await crawlRes.json();
    setLinkedFileIds(new Set(files.map((f) => f.id)));
    setCrawledSources(Array.isArray(crawled) ? crawled : []);
  };

  useEffect(() => {
    fetchData().finally(() => setLoading(false));
    // Poll every 8s while any source is in pending/crawling state
    const interval = setInterval(() => {
      if (crawledSources.some((s) => s.status === 'pending' || s.status === 'crawling')) {
        fetchData();
      }
    }, 8000);
    return () => clearInterval(interval);
  }, [bot.id, crawledSources.some((s) => s.status === 'pending' || s.status === 'crawling')]);

  const toggleFile = async (fileId: string) => {
    const isLinked = linkedFileIds.has(fileId);
    setToggling(fileId);
    if (isLinked) {
      await fetch(`/api/chatbot/${bot.id}/files?fileId=${fileId}`, { method: 'DELETE' });
      setLinkedFileIds((prev) => { const n = new Set(prev); n.delete(fileId); return n; });
    } else {
      await fetch(`/api/chatbot/${bot.id}/files`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileId }),
      });
      setLinkedFileIds((prev) => new Set([...prev, fileId]));
    }
    setToggling(null);
  };

  const submitCrawl = async () => {
    setCrawlError('');
    if (!urlInput.trim()) { setCrawlError('Please enter a URL'); return; }
    try { new URL(urlInput); } catch { setCrawlError('Invalid URL — please include https://'); return; }

    setCrawlSubmitting(true);
    const res = await fetch(`/api/chatbot/${bot.id}/crawl`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: urlInput.trim(), crawlDepth }),
    });
    setCrawlSubmitting(false);

    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setCrawlError(d.error ?? 'Failed to submit crawl');
      return;
    }

    const newSource: DBCrawledSource = await res.json();
    setCrawledSources((prev) => [newSource, ...prev]);
    setUrlInput('');
    setShowAddUrl(false);
  };

  const deleteSource = async (sourceId: string) => {
    await fetch(`/api/chatbot/${bot.id}/crawl?sourceId=${sourceId}`, { method: 'DELETE' });
    setCrawledSources((prev) => prev.filter((s) => s.id !== sourceId));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const linkedFiles = allFiles.filter((f) => linkedFileIds.has(f.id));
  const unlinkedFiles = allFiles.filter((f) => !linkedFileIds.has(f.id));
  const totalSources = linkedFiles.length + crawledSources.filter((s) => s.status === 'embedded').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-semibold">Knowledge Sources</h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            {totalSources} indexed source{totalSources !== 1 ? 's' : ''} — files and crawled web pages
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => { fetchData(); }}
            className="p-1.5 rounded-lg border hover:bg-muted transition-colors"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowAddUrl((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition-colors"
          >
            <Globe className="w-3.5 h-3.5" />
            {showAddUrl ? 'Cancel' : 'Add URL'}
          </button>
        </div>
      </div>

      {/* URL crawler input */}
      {showAddUrl && (
        <div className="p-4 rounded-xl border bg-muted/20 space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-indigo-500" />
            Crawl a Website
          </h3>
          <p className="text-xs text-muted-foreground">
            Enter any URL. EduAI will fetch the page content, extract readable text, and index it
            as a knowledge source for your chatbot — no file upload needed.
          </p>
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submitCrawl()}
            placeholder="https://example.com/lecture-notes"
            className="w-full px-3 py-2 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <div className="flex items-center gap-3">
            <div>
              <p className="text-xs font-medium mb-1.5">Crawl depth</p>
              <div className="flex gap-1.5">
                {([1, 2, 3] as CrawlDepth[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setCrawlDepth(d)}
                    className={`px-3 py-1 rounded-lg text-xs border transition-colors ${
                      crawlDepth === d
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'hover:border-indigo-300'
                    }`}
                  >
                    {d === 1 ? 'Single page' : d === 2 ? 'Site (2 levels)' : 'Deep (3 levels)'}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {crawlDepth === 1
                  ? 'Index only the URL you enter.'
                  : crawlDepth === 2
                  ? 'Index the URL + links from that page (same domain).'
                  : 'Index 3 levels deep — best for documentation sites.'}
              </p>
            </div>
          </div>
          {crawlError && (
            <p className="text-xs text-red-500">{crawlError}</p>
          )}
          <button
            type="button"
            onClick={submitCrawl}
            disabled={crawlSubmitting}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 transition-colors"
          >
            {crawlSubmitting ? (
              <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Submitting…</>
            ) : (
              <><Globe className="w-3.5 h-3.5" /> Start Crawl</>
            )}
          </button>
        </div>
      )}

      {/* Crawled sources */}
      {crawledSources.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold mb-2 flex items-center gap-2">
            <Globe className="w-3.5 h-3.5 text-indigo-500" />
            Crawled Web Sources ({crawledSources.length})
          </h3>
          <div className="space-y-2">
            {crawledSources.map((s) => (
              <CrawledRow key={s.id} source={s} onDelete={deleteSource} />
            ))}
          </div>
        </div>
      )}

      {/* Linked files */}
      <div>
        <h3 className="text-sm font-semibold mb-2 flex items-center gap-2">
          <FileText className="w-3.5 h-3.5 text-indigo-500" />
          Linked Files ({linkedFiles.length})
        </h3>
        {linkedFiles.length === 0 ? (
          <div className="py-6 text-center border-2 border-dashed rounded-xl">
            <p className="text-sm text-muted-foreground">No files linked yet.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {linkedFiles.map((f) => (
              <FileRow
                key={f.id}
                file={f}
                linked
                onToggle={() => toggleFile(f.id)}
                toggling={toggling === f.id}
              />
            ))}
          </div>
        )}
      </div>

      {/* Unlinked files (collapsible) */}
      {unlinkedFiles.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowUnlinked((v) => !v)}
            className="flex items-center gap-2 text-sm font-semibold hover:text-indigo-600 transition-colors"
          >
            {showUnlinked ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            Add from File Library ({unlinkedFiles.length} available)
          </button>
          {showUnlinked && (
            <div className="space-y-2 mt-2">
              {unlinkedFiles.map((f) => (
                <FileRow
                  key={f.id}
                  file={f}
                  linked={false}
                  onToggle={() => toggleFile(f.id)}
                  toggling={toggling === f.id}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {crawledSources.length === 0 && linkedFiles.length === 0 && allFiles.length === 0 && (
        <div className="py-12 text-center border-2 border-dashed rounded-xl">
          <AlertCircle className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm font-medium mb-1">No knowledge sources yet</p>
          <p className="text-xs text-muted-foreground mb-4">
            Add a URL to crawl, or upload files in the Files section.
          </p>
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={() => setShowAddUrl(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 transition-colors"
            >
              <Globe className="w-3 h-3" /> Crawl URL
            </button>
            <a
              href="/files"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs hover:bg-muted transition-colors"
            >
              <FileText className="w-3 h-3" /> Upload Files
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
