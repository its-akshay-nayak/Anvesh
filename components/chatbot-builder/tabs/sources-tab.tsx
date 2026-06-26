'use client';

import { useEffect, useState } from 'react';
import useSWR from 'swr';
import type { DBChatbot, DBManagedFileType, DBCrawledSource, DBFileFolder } from '@/lib/db/schema';
import {
  Globe, FileText, Plus, Trash2, CheckCircle2, Clock,
  AlertCircle, Loader2, RefreshCw, ChevronDown, ChevronUp,
  FolderIcon, CheckSquareIcon, SquareIcon,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { fetcher, cn } from '@/lib/utils';
import { uploadManagedFile } from '@/lib/files/upload-client';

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
  onRetryIndex,
  retrying,
}: {
  file: DBManagedFileType;
  linked: boolean;
  onToggle: () => void;
  toggling: boolean;
  onRetryIndex?: () => void;
  retrying?: boolean;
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
          {file.embeddingStatus === 'ready' || file.isEmbedded ? (
            <span className="inline-flex items-center gap-1 text-xs text-green-600">
              <CheckCircle2 className="w-3 h-3" /> Indexed
            </span>
          ) : file.embeddingStatus === 'error' ? (
            <span className="inline-flex items-center gap-1 text-xs text-red-600" title={file.embeddingError ?? undefined}>
              <AlertCircle className="w-3 h-3" /> Index failed
              {onRetryIndex && (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); onRetryIndex(); }}
                  disabled={retrying}
                  className="ml-1 underline hover:no-underline disabled:opacity-50"
                >
                  Retry
                </button>
              )}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs text-amber-600">
              <Loader2 className="w-3 h-3 animate-spin" /> Indexing…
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
  const [includeInput, setIncludeInput] = useState('');
  const [excludeInput, setExcludeInput] = useState('');
  const [crawlSubmitting, setCrawlSubmitting] = useState(false);
  const [crawlError, setCrawlError] = useState('');
  const [showUnlinked, setShowUnlinked] = useState(false);

  // Folder filter & multi-select for library picker
  const [libraryFolder, setLibraryFolder] = useState<string>('__ALL__');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkAdding, setBulkAdding] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const { data: folders } = useSWR<DBFileFolder[]>('/api/folders', fetcher);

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
    const indexing = allFiles.some(
      (f) =>
        linkedFileIds.has(f.id) &&
        f.embeddingStatus !== 'ready' &&
        f.embeddingStatus !== 'error' &&
        !f.isEmbedded,
    );
    const crawling = crawledSources.some(
      (s) => s.status === 'pending' || s.status === 'crawling',
    );
    if (!indexing && !crawling) return;
    const interval = setInterval(() => fetchData(), 8000);
    return () => clearInterval(interval);
  }, [bot.id, allFiles, linkedFileIds, crawledSources]);

  const handleBotUpload = async (file: File) => {
    setUploading(true);
    setUploadError('');
    try {
      await uploadManagedFile({ file, chatbotId: bot.id });
      await fetchData();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const retryIndex = async (fileId: string) => {
    setRetryingId(fileId);
    await fetch(`/api/files/${fileId}/reindex`, { method: 'POST' });
    await fetchData();
    setRetryingId(null);
  };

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

    const toPatterns = (raw: string) =>
      raw.split(',').map((s) => s.trim()).filter(Boolean);

    setCrawlSubmitting(true);
    const res = await fetch(`/api/chatbot/${bot.id}/crawl`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: urlInput.trim(),
        crawlDepth,
        includePatterns: toPatterns(includeInput),
        excludePatterns: toPatterns(excludeInput),
      }),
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
    setIncludeInput('');
    setExcludeInput('');
    setShowAddUrl(false);
  };

  const deleteSource = async (sourceId: string) => {
    await fetch(`/api/chatbot/${bot.id}/crawl?sourceId=${sourceId}`, { method: 'DELETE' });
    setCrawledSources((prev) => prev.filter((s) => s.id !== sourceId));
  };

  const bulkAddSelected = async () => {
    setBulkAdding(true);
    await Promise.all(
      [...selectedIds].map((fileId) =>
        fetch(`/api/chatbot/${bot.id}/files`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileId }),
        }),
      ),
    );
    setLinkedFileIds((prev) => new Set([...prev, ...selectedIds]));
    setSelectedIds(new Set());
    setBulkAdding(false);
  };

  const linkedFiles = allFiles.filter((f) => linkedFileIds.has(f.id));
  const unlinkedFiles = allFiles.filter((f) => !linkedFileIds.has(f.id));
  const libraryFiles =
    libraryFolder === '__ALL__' ? unlinkedFiles :
    libraryFolder === '__NONE__' ? unlinkedFiles.filter((f) => !f.folderId) :
    unlinkedFiles.filter((f) => f.folderId === libraryFolder);

  const totalSources = linkedFiles.length + crawledSources.filter((s) => s.status === 'embedded').length;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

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
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium hover:bg-muted transition-colors cursor-pointer">
            {uploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileText className="w-3.5 h-3.5" />
            )}
            Upload &amp; link
            <input
              type="file"
              className="sr-only"
              accept=".pdf,.docx,.pptx,.txt,.md,.csv,.json"
              disabled={uploading}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleBotUpload(f);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </div>

      {uploadError && (
        <p className="text-sm text-red-600">{uploadError}</p>
      )}

      {/* URL crawler input */}
      {showAddUrl && (
        <div className="p-4 rounded-xl border bg-muted/20 space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-indigo-500" />
            Crawl a Website
          </h3>
          <p className="text-xs text-muted-foreground">
            Enter any URL. AnveshAI will fetch the page content, extract readable text, and index it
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
          {/* URL patterns */}
          {crawlDepth > 1 && (
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label htmlFor="crawl-include" className="text-xs font-medium block mb-1">
                  Include paths <span className="text-muted-foreground">(optional)</span>
                </label>
                <input
                  id="crawl-include"
                  type="text"
                  value={includeInput}
                  onChange={(e) => setIncludeInput(e.target.value)}
                  placeholder="/docs/*, /guides/*"
                  className="w-full px-3 py-1.5 rounded-lg border bg-background text-xs focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <p className="text-xs text-muted-foreground mt-1">Comma-separated glob patterns. Only matching URLs are crawled.</p>
              </div>
              <div>
                <label htmlFor="crawl-exclude" className="text-xs font-medium block mb-1">
                  Exclude paths <span className="text-muted-foreground">(optional)</span>
                </label>
                <input
                  id="crawl-exclude"
                  type="text"
                  value={excludeInput}
                  onChange={(e) => setExcludeInput(e.target.value)}
                  placeholder="/blog/*, /pricing/*"
                  className="w-full px-3 py-1.5 rounded-lg border bg-background text-xs focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <p className="text-xs text-muted-foreground mt-1">Comma-separated. Matching URLs are skipped.</p>
              </div>
            </div>
          )}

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
                onRetryIndex={() => retryIndex(f.id)}
                retrying={retryingId === f.id}
              />
            ))}
          </div>
        )}
      </div>

      {/* File Library Picker */}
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
            <div className="mt-3 rounded-xl border overflow-hidden">
              {/* Folder filter tabs */}
              <div className="flex items-center gap-1 px-3 py-2 bg-muted/30 border-b overflow-x-auto">
                <FolderFilterTab
                  label="All"
                  count={unlinkedFiles.length}
                  active={libraryFolder === '__ALL__'}
                  onClick={() => setLibraryFolder('__ALL__')}
                />
                <FolderFilterTab
                  label="Unsorted"
                  count={unlinkedFiles.filter((f) => !f.folderId).length}
                  active={libraryFolder === '__NONE__'}
                  onClick={() => setLibraryFolder('__NONE__')}
                />
                {folders?.map((folder) => (
                  <FolderFilterTab
                    key={folder.id}
                    label={folder.name}
                    count={unlinkedFiles.filter((f) => f.folderId === folder.id).length}
                    active={libraryFolder === folder.id}
                    color={folder.color}
                    onClick={() => setLibraryFolder(folder.id)}
                  />
                ))}
              </div>

              {/* Bulk-select toolbar */}
              {libraryFiles.length > 0 && (
                <div className="flex items-center justify-between px-3 py-1.5 bg-muted/10 border-b text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedIds.size === libraryFiles.length) {
                        setSelectedIds(new Set());
                      } else {
                        setSelectedIds(new Set(libraryFiles.map((f) => f.id)));
                      }
                    }}
                    className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {selectedIds.size === libraryFiles.length && libraryFiles.length > 0 ? (
                      <CheckSquareIcon className="w-3.5 h-3.5 text-indigo-500" />
                    ) : (
                      <SquareIcon className="w-3.5 h-3.5" />
                    )}
                    {selectedIds.size > 0
                      ? `${selectedIds.size} selected`
                      : 'Select all'}
                  </button>
                  {selectedIds.size > 0 && (
                    <button
                      type="button"
                      onClick={bulkAddSelected}
                      disabled={bulkAdding}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700 disabled:opacity-60 transition-colors"
                    >
                      {bulkAdding ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Plus className="w-3 h-3" />
                      )}
                      Add {selectedIds.size} file{selectedIds.size !== 1 ? 's' : ''}
                    </button>
                  )}
                </div>
              )}

              {/* File rows with checkboxes */}
              <div className="divide-y max-h-64 overflow-y-auto">
                {libraryFiles.length === 0 ? (
                  <p className="text-center text-sm text-muted-foreground py-6">
                    No files in this folder.
                  </p>
                ) : (
                  libraryFiles.map((f) => (
                    <div key={f.id} className="flex items-center gap-2 px-3">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedIds((prev) => {
                            const n = new Set(prev);
                            n.has(f.id) ? n.delete(f.id) : n.add(f.id);
                            return n;
                          })
                        }
                        className="flex-shrink-0 p-1 text-muted-foreground hover:text-indigo-500 transition-colors"
                      >
                        {selectedIds.has(f.id) ? (
                          <CheckSquareIcon className="w-4 h-4 text-indigo-500" />
                        ) : (
                          <SquareIcon className="w-4 h-4" />
                        )}
                      </button>
                      <div className="flex-1 min-w-0">
                        <FileRow
                          file={f}
                          linked={false}
                          onToggle={() => toggleFile(f.id)}
                          toggling={toggling === f.id}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {crawledSources.length === 0 && linkedFiles.length === 0 && allFiles.length === 0 && (
        <div className="py-12 text-center border-2 border-dashed rounded-xl">
          <AlertCircle className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm font-medium mb-1">No knowledge sources yet</p>
          <p className="text-xs text-muted-foreground mb-4">
            Add a URL to crawl, or use <strong>Upload &amp; link</strong> to index a file for this bot.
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

function FolderFilterTab({
  label,
  count,
  active,
  color,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  color?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors shrink-0',
        active
          ? 'bg-indigo-600 text-white'
          : 'hover:bg-muted text-muted-foreground',
      )}
    >
      {color && (
        <FolderIcon className="w-3 h-3" style={{ color }} />
      )}
      {label}
      <span
        className={cn(
          'ml-0.5 px-1.5 py-0.5 rounded-full text-xs',
          active ? 'bg-white/20' : 'bg-muted',
        )}
      >
        {count}
      </span>
    </button>
  );
}
