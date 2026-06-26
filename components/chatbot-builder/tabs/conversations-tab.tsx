'use client';

import { useEffect, useState, useCallback } from 'react';
import type { DBStudentSession, DBStudentMessage } from '@/lib/db/schema';
import { formatDistanceToNow, format } from 'date-fns';
import {
  MessageSquare, ChevronRight, ThumbsUp, ThumbsDown, ArrowLeft,
  Search, Download, BookOpen, Bot, Copy, Check,
} from 'lucide-react';

interface SessionWithCount extends DBStudentSession {
  messageCount?: number;
}

export function ConversationsTab({ botId }: { botId: string }) {
  const [sessions, setSessions] = useState<SessionWithCount[]>([]);
  const [filtered, setFiltered] = useState<SessionWithCount[]>([]);
  const [selectedSession, setSelectedSession] = useState<SessionWithCount | null>(null);
  const [messages, setMessages] = useState<DBStudentMessage[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [search, setSearch] = useState('');
  const [copied, setCopied] = useState(false);

  const loadSessions = useCallback(() => {
    setLoadingSessions(true);
    fetch(`/api/chatbot/${botId}/conversations?limit=50`)
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setSessions(list);
        setFiltered(list);
      })
      .finally(() => setLoadingSessions(false));
  }, [botId]);

  useEffect(() => { loadSessions(); }, [loadSessions]);

  useEffect(() => {
    if (!search.trim()) {
      setFiltered(sessions);
    } else {
      const q = search.toLowerCase();
      setFiltered(sessions.filter((s) =>
        s.sessionToken.toLowerCase().includes(q) ||
        String((s.metadata as { lang?: string })?.lang ?? '').toLowerCase().includes(q),
      ));
    }
  }, [search, sessions]);

  const openSession = async (session: SessionWithCount) => {
    setSelectedSession(session);
    setLoadingMessages(true);
    const data = await fetch(
      `/api/chatbot/${botId}/conversations?sessionId=${session.id}`,
    ).then((r) => r.json());
    setMessages(Array.isArray(data) ? data : []);
    setLoadingMessages(false);
  };

  const copyTranscript = () => {
    if (!selectedSession || messages.length === 0) return;
    const lines = [
      `Session: ${selectedSession.sessionToken}`,
      `Date: ${format(new Date(selectedSession.createdAt), 'PPp')}`,
      '',
      ...messages.map((m) =>
        `[${m.role === 'user' ? 'Student' : 'Assistant'}]\n${m.content}`,
      ),
    ];
    navigator.clipboard.writeText(lines.join('\n\n')).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const downloadTranscript = () => {
    if (!selectedSession || messages.length === 0) return;
    const lines = [
      `Session: ${selectedSession.sessionToken}`,
      `Date: ${format(new Date(selectedSession.createdAt), 'PPp')}`,
      '',
      ...messages.map((m) =>
        `[${m.role === 'user' ? 'Student' : 'Assistant'}]\n${m.content}`,
      ),
    ];
    const blob = new Blob([lines.join('\n\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `session-${selectedSession.sessionToken.slice(0, 8)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loadingSessions) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (sessions.length === 0) {
    return (
      <div className="py-16 text-center">
        <MessageSquare className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-40" />
        <p className="text-sm font-medium">No student conversations yet</p>
        <p className="text-xs text-muted-foreground mt-1">
          Share your chatbot link with students to start seeing sessions here.
        </p>
      </div>
    );
  }

  /* ── Session list ─────────────────────────── */
  if (!selectedSession) {
    return (
      <div className="space-y-4">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search sessions…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        <p className="text-xs text-muted-foreground">
          {filtered.length} of {sessions.length} sessions
        </p>

        <div className="space-y-2">
          {filtered.map((s) => {
            const meta = s.metadata as { lang?: string; country?: string } | null;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => openSession(s)}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border hover:bg-muted/40 transition-colors text-left group"
              >
                <div className="w-9 h-9 rounded-full gradient-teal flex items-center justify-center text-background text-xs font-bold uppercase flex-shrink-0">
                  {s.sessionToken.slice(0, 2)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium font-mono">
                    {s.sessionToken.slice(0, 8)}…
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Last active {formatDistanceToNow(new Date(s.lastActiveAt), { addSuffix: true })}
                    {meta?.lang && <> · {meta.lang.toUpperCase()}</>}
                    {meta?.country && <> · {meta.country}</>}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground flex-shrink-0 transition-colors" />
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  /* ── Replay view ──────────────────────────── */
  const helpful = messages.filter((m) => m.isHelpful === true).length;
  const unhelpful = messages.filter((m) => m.isHelpful === false).length;
  const kbHits = messages.filter((m) => m.hadKnowledgeBaseHit).length;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex items-center gap-3 flex-wrap">
        <button
          type="button"
          onClick={() => { setSelectedSession(null); setMessages([]); }}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> All sessions
        </button>

        <span className="flex-1" />

        <button
          type="button"
          onClick={copyTranscript}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border hover:bg-muted transition-colors text-xs font-medium"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied!' : 'Copy'}
        </button>

        <button
          type="button"
          onClick={downloadTranscript}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border hover:bg-muted transition-colors text-xs font-medium"
        >
          <Download className="w-3.5 h-3.5" /> Export
        </button>
      </div>

      {/* Session meta */}
      <div className="rounded-xl border bg-card px-4 py-3 space-y-1">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Session</p>
        <p className="text-sm font-mono font-medium">{selectedSession.sessionToken}</p>
        <p className="text-xs text-muted-foreground">
          Started {format(new Date(selectedSession.createdAt), 'PPp')} ·{' '}
          Last active {formatDistanceToNow(new Date(selectedSession.lastActiveAt), { addSuffix: true })}
        </p>
      </div>

      {/* Stats row */}
      {messages.length > 0 && (
        <div className="grid grid-cols-4 gap-2 text-center">
          {[
            { label: 'Messages', value: messages.length },
            { label: 'KB hits', value: kbHits },
            { label: 'Helpful', value: helpful, color: 'text-green-600' },
            { label: 'Unhelpful', value: unhelpful, color: 'text-red-500' },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-card border rounded-lg px-2 py-2">
              <p className={`text-lg font-bold ${color ?? ''}`}>{value}</p>
              <p className="text-xs text-muted-foreground">{label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Messages */}
      {loadingMessages ? (
        <div className="flex items-center justify-center py-10">
          <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : messages.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-10">No messages in this session.</p>
      ) : (
        <div className="space-y-3 pb-4">
          {messages.map((m, idx) => (
            <div key={m.id} className={`flex gap-3 ${m.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
              {/* Avatar */}
              <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-1 ${
                m.role === 'user' ? 'bg-primary/10 text-primary' : 'gradient-teal text-background'
              }`}>
                {m.role === 'user'
                  ? <BookOpen className="w-3.5 h-3.5" />
                  : <Bot className="w-3.5 h-3.5" />
                }
              </div>

              <div className={`max-w-[78%] space-y-1 ${m.role === 'user' ? 'items-end' : 'items-start'} flex flex-col`}>
                <div className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-primary text-primary-foreground rounded-tr-sm'
                    : 'bg-card border rounded-tl-sm'
                }`}>
                  {m.content}
                </div>

                {/* Meta row */}
                <div className="flex items-center gap-2 text-xs text-muted-foreground px-1">
                  <span>{format(new Date(m.createdAt), 'HH:mm:ss')}</span>
                  {m.role === 'assistant' && (
                    <>
                      {m.hadKnowledgeBaseHit
                        ? <span className="text-green-600 font-medium">✓ KB</span>
                        : <span className="text-amber-500">⚠ No KB</span>
                      }
                      {m.isHelpful === true && <ThumbsUp className="w-3 h-3 text-green-500" />}
                      {m.isHelpful === false && <ThumbsDown className="w-3 h-3 text-red-500" />}
                    </>
                  )}
                </div>

                {/* Sources */}
                {m.role === 'assistant' && Array.isArray(m.sources) && m.sources.length > 0 && (
                  <div className="flex flex-wrap gap-1 px-1">
                    {(m.sources as Array<{ id: string; url: string; title: string }>).map((src) => (
                      <a
                        key={src.id}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-primary/5 text-primary hover:bg-primary/10 transition-colors"
                      >
                        {src.title || src.url}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
