'use client';

import { useEffect, useState } from 'react';
import type { DBChatbot, DBManagedFileType } from '@/lib/db/schema';
import { Plus, Trash2, FileText, CheckCircle2, Clock, AlertCircle } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface Props {
  bot: DBChatbot;
  allFiles: DBManagedFileType[];
}

export function FilesTab({ bot, allFiles }: Props) {
  const [linkedFileIds, setLinkedFileIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/chatbot/${bot.id}/files`)
      .then((r) => r.json())
      .then((files: DBManagedFileType[]) => {
        setLinkedFileIds(new Set(files.map((f) => f.id)));
      })
      .finally(() => setLoading(false));
  }, [bot.id]);

  const toggle = async (fileId: string) => {
    const isLinked = linkedFileIds.has(fileId);
    setToggling(fileId);

    if (isLinked) {
      await fetch(`/api/chatbot/${bot.id}/files?fileId=${fileId}`, { method: 'DELETE' });
      setLinkedFileIds((prev) => {
        const next = new Set(prev);
        next.delete(fileId);
        return next;
      });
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

  const linked = allFiles.filter((f) => linkedFileIds.has(f.id));
  const unlinked = allFiles.filter((f) => !linkedFileIds.has(f.id));

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  function FileRow({ file, linked }: { file: DBManagedFileType; linked: boolean }) {
    return (
      <div className="flex items-center gap-3 py-3 px-4 rounded-lg border hover:bg-muted/50 transition-colors">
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
          onClick={() => toggle(file.id)}
          disabled={toggling === file.id}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 ${
            linked
              ? 'bg-red-50 text-red-600 border border-red-200 hover:bg-red-100'
              : 'bg-indigo-50 text-indigo-600 border border-indigo-200 hover:bg-indigo-100'
          }`}
        >
          {linked ? (
            <>
              <Trash2 className="w-3 h-3" /> Remove
            </>
          ) : (
            <>
              <Plus className="w-3 h-3" /> Add
            </>
          )}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-sm">
            Knowledge Base ({linked.length} file{linked.length !== 1 ? 's' : ''})
          </h2>
          <a
            href="/files"
            className="text-xs text-indigo-600 hover:text-indigo-700"
            target="_blank"
            rel="noopener noreferrer"
          >
            Manage all files →
          </a>
        </div>

        {linked.length === 0 ? (
          <div className="py-8 text-center border-2 border-dashed rounded-xl">
            <AlertCircle className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">
              No files linked yet. Add files from your library below.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {linked.map((f) => (
              <FileRow key={f.id} file={f} linked />
            ))}
          </div>
        )}
      </div>

      {unlinked.length > 0 && (
        <div>
          <h2 className="font-semibold text-sm mb-3">Your File Library</h2>
          <div className="space-y-2">
            {unlinked.map((f) => (
              <FileRow key={f.id} file={f} linked={false} />
            ))}
          </div>
        </div>
      )}

      {allFiles.length === 0 && (
        <div className="py-8 text-center border-2 border-dashed rounded-xl">
          <p className="text-sm text-muted-foreground mb-3">
            No files uploaded yet. Upload course materials first.
          </p>
          <a
            href="/files"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Upload Files
          </a>
        </div>
      )}
    </div>
  );
}
