'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useChat } from '@ai-sdk/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import Link from 'next/link';
import {
  ThumbsUp,
  ThumbsDown,
  Send,
  Sparkles,
  ShieldCheck,
  AlertCircle,
  Bot,
  Star,
  Trash2,
} from 'lucide-react';
import { extractMessageText } from '@/lib/chatbot/defaults';
import { cn } from '@/lib/utils';
import {
  CitationSources,
  type CitationSource,
} from '@/components/public-chat/citation-sources';
import {
  extractCitationSourcesFromParts,
  formatSourceDisplayTitle,
  linkInlineCitations,
} from '@/lib/chatbot/source-display';
import {
  getOrCreateStudentSessionToken,
  rotateStudentSessionToken,
} from '@/lib/chatbot/student-session';

interface PublicChatUIProps {
  slug: string;
  name: string;
  description?: string;
  avatarEmoji: string;
  welcomeMessage: string;
  themeColor: string;
  conversationStarters: string[];
  isEmbed?: boolean;
  studySystemSuffix?: string;
}

interface PublicChatPanelProps extends PublicChatUIProps {
  sessionToken: string;
  onNewSession: () => void;
}

function hexToRgb(hex: string) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? `${Number.parseInt(result[1], 16)}, ${Number.parseInt(result[2], 16)}, ${Number.parseInt(result[3], 16)}`
    : '20, 184, 166';
}

export function PublicChatUI(props: PublicChatUIProps) {
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const warmupStarted = useRef(false);

  useEffect(() => {
    setSessionToken(getOrCreateStudentSessionToken(props.slug));
  }, [props.slug]);

  useEffect(() => {
    if (warmupStarted.current) return;
    warmupStarted.current = true;
    fetch('/api/public/warmup').catch(() => undefined);
  }, []);

  const handleNewSession = useCallback(() => {
    setSessionToken(rotateStudentSessionToken(props.slug));
  }, [props.slug]);

  if (!sessionToken) {
    const rgb = hexToRgb(props.themeColor);
    return (
      <div className="flex h-full items-center justify-center bg-[#0a1214]">
        <div className="flex flex-col items-center gap-3 text-slate-400">
          <div
            className="h-10 w-10 rounded-2xl flex items-center justify-center text-xl"
            style={{ background: `rgba(${rgb}, 0.2)` }}
          >
            {props.avatarEmoji}
          </div>
          <div className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-500"
                style={{ animationDelay: `${i * 150}ms` }}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <PublicChatPanel
      key={sessionToken}
      {...props}
      sessionToken={sessionToken}
      onNewSession={handleNewSession}
    />
  );
}

function PublicChatPanel({
  slug,
  name,
  description,
  avatarEmoji,
  welcomeMessage,
  themeColor,
  conversationStarters,
  isEmbed = false,
  studySystemSuffix,
  sessionToken,
  onNewSession,
}: PublicChatPanelProps) {
  const [ratings, setRatings] = useState<Record<string, boolean | null>>({});
  const [sourcesMap, setSourcesMap] = useState<Record<string, CitationSource[]>>({});
  const [starred, setStarred] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem(`starred_${slug}`) ?? '{}');
    } catch { return {}; }
  });
  const [inputValue, setInputValue] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const rgb = hexToRgb(themeColor);

  const { messages, append, isLoading, error, setMessages } = useChat({
    api: '/api/public/chat',
    id: `public-${slug}-${sessionToken}`,
    body: {
      slug,
      sessionToken,
      ...(studySystemSuffix ? { studySystemSuffix } : {}),
    },
    experimental_prepareRequestBody: ({ messages: chatMessages }) => {
      const lastUser = [...chatMessages].reverse().find((m) => m.role === 'user');
      return {
        slug,
        sessionToken,
        message: extractMessageText(lastUser),
        ...(studySystemSuffix ? { studySystemSuffix } : {}),
      };
    },
    onFinish: (message) => {
      const sources = extractCitationSourcesFromParts(message.parts) as CitationSource[];
      if (sources.length > 0) {
        setSourcesMap((prev) => ({
          ...prev,
          [message.id]: sources,
        }));
      }
    },
    onError: (err) => {
      setChatError(err.message || 'Something went wrong. Please try again.');
    },
    onResponse: async (response) => {
      if (!response.ok) {
        try {
          const data = await response.clone().json();
          if (data?.error && typeof data.error === 'string') {
            setChatError(data.error);
          }
        } catch {
          /* ignore parse errors */
        }
      }
    },
  });

  // Load chat history from DB on mount so messages survive page refreshes
  useEffect(() => {
    fetch(`/api/public/chat?slug=${encodeURIComponent(slug)}&session=${encodeURIComponent(sessionToken)}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((hist: Array<{
        id: string;
        role: string;
        content: string;
        sources?: CitationSource[];
      }>) => {
        if (Array.isArray(hist) && hist.length > 0) {
          setMessages(
            hist.map((m) => ({
              id: m.id,
              role: m.role as 'user' | 'assistant',
              content: m.content,
            })),
          );
          const restored: Record<string, CitationSource[]> = {};
          for (const m of hist) {
            if (m.role === 'assistant' && Array.isArray(m.sources) && m.sources.length > 0) {
              restored[m.id] = m.sources;
            }
          }
          if (Object.keys(restored).length > 0) {
            setSourcesMap(restored);
          }
        }
      })
      .catch(() => {/* history unavailable — start fresh */})
      .finally(() => setHistoryLoaded(true));
  }, [slug, sessionToken, setMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    if (error) setChatError(error.message);
  }, [error]);

  const handleSend = useCallback(
    (text?: string) => {
      const content = text ?? inputValue.trim();
      if (!content || isLoading) return;
      setInputValue('');
      setChatError(null);
      append({ role: 'user', content });
    },
    [inputValue, isLoading, append],
  );

  const handleRate = async (messageId: string, isHelpful: boolean) => {
    setRatings((prev) => ({ ...prev, [messageId]: isHelpful }));
    await fetch(`/api/public/message/${messageId}/rate`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isHelpful }),
    });
  };

  const handleStar = (messageId: string) => {
    setStarred((prev) => {
      const next = { ...prev, [messageId]: !prev[messageId] };
      try { localStorage.setItem(`starred_${slug}`, JSON.stringify(next)); } catch { /* noop */ }
      return next;
    });
  };

  const handleClearChat = () => {
    onNewSession();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const showStarters =
    messages.length === 0 && conversationStarters.filter(Boolean).length > 0;

  const lastMessage = messages[messages.length - 1];
  const streamingAssistantId =
    isLoading && lastMessage?.role === 'assistant' ? lastMessage.id : null;

  function sourcesForMessage(messageId: string): CitationSource[] {
    const msg = messages.find((m) => m.id === messageId);
    const fromParts = extractCitationSourcesFromParts(msg?.parts) as CitationSource[];
    if (fromParts.length > 0) return fromParts;
    return sourcesMap[messageId] ?? [];
  }

  function renderAssistantMarkdown(content: string, sources: CitationSource[]) {
    const linked = linkInlineCitations(content, sources);
    return (
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => {
            const label = String(children);
            const isCitation =
              href?.startsWith('citation:') && !Number.isNaN(Number(label));
            if (isCitation) {
              const n = Number(label);
              const src = sources[n - 1];
              const docLabel = src ? formatSourceDisplayTitle(src.title) : `Source ${n}`;
              return (
                <a
                  href={src?.url ?? `#source-${n}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mx-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white no-underline transition-opacity hover:opacity-80"
                  style={{ background: `rgba(${rgb}, 0.65)` }}
                  title={docLabel}
                  aria-label={`Open source: ${docLabel}`}
                >
                  {n}
                </a>
              );
            }
            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-teal-400 underline underline-offset-2"
              >
                {children}
              </a>
            );
          },
        }}
      >
        {linked}
      </ReactMarkdown>
    );
  }

  // Don't render the chat UI until we know the history state (avoids double welcome)
  if (!historyLoaded) {
    return (
      <div className="flex h-full items-center justify-center bg-[#0a1214]">
        <div className="flex flex-col items-center gap-3 text-slate-400">
          <div
            className="h-10 w-10 rounded-2xl flex items-center justify-center text-xl"
            style={{ background: `rgba(${rgb}, 0.2)` }}
          >
            {avatarEmoji}
          </div>
          <div className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-500"
                style={{ animationDelay: `${i * 150}ms` }}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative flex h-full min-h-0 flex-col bg-[#0a1214] text-slate-100"
      style={{ '--theme-rgb': rgb } as React.CSSProperties}
    >
      {/* Ambient background */}
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          background: `radial-gradient(ellipse 80% 50% at 50% -10%, rgba(${rgb}, 0.25), transparent),
                       radial-gradient(ellipse 60% 40% at 100% 100%, rgba(${rgb}, 0.12), transparent)`,
        }}
      />

      {/* Header */}
      <header className="relative z-10 shrink-0 border-b border-white/10 bg-[#0d1719]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center gap-4 px-4 py-4">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-2xl shadow-lg"
            style={{
              background: `linear-gradient(135deg, rgba(${rgb}, 0.35), rgba(${rgb}, 0.12))`,
              border: `1px solid rgba(${rgb}, 0.35)`,
            }}
          >
            {avatarEmoji}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-semibold tracking-tight">{name}</h1>
            {description ? (
              <p className="mt-0.5 line-clamp-2 text-sm text-slate-400">{description}</p>
            ) : (
              <div className="mt-1 flex items-center gap-1.5 text-xs text-emerald-400">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                Online · Ready to help
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            {messages.length > 0 && (
              <div className="relative">
                {showClearConfirm ? (
                  <div className="flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-950/60 px-3 py-1.5">
                    <span className="text-xs text-red-300">Clear chat?</span>
                    <button
                      type="button"
                      onClick={handleClearChat}
                      className="text-xs text-red-400 hover:text-red-200 font-medium"
                    >
                      Yes
                    </button>
                    <span className="text-red-700">·</span>
                    <button
                      type="button"
                      onClick={() => setShowClearConfirm(false)}
                      className="text-xs text-slate-400 hover:text-slate-200"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowClearConfirm(true)}
                    className="flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-slate-400 transition-colors hover:border-red-500/30 hover:text-red-400"
                    title="Start a new private conversation"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span className="hidden sm:inline">New chat</span>
                  </button>
                )}
              </div>
            )}
            {!isEmbed && (
              <Link
                href="/"
                className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-400 transition-colors hover:border-white/20 hover:text-slate-200 sm:flex"
              >
                <Bot className="h-3.5 w-3.5" style={{ color: `rgb(${rgb})` }} />
                AnveshAI
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Messages */}
      <div className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col min-h-0">
        <div className="flex-1 overflow-y-auto px-4 py-6 space-y-5">
          {/* Welcome card */}
          <div className="flex gap-3">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg"
              style={{ background: `rgba(${rgb}, 0.2)` }}
            >
              {avatarEmoji}
            </div>
            <div
              className="max-w-[85%] rounded-2xl rounded-tl-md border px-4 py-3 text-sm leading-relaxed text-slate-200"
              style={{
                background: `rgba(${rgb}, 0.08)`,
                borderColor: `rgba(${rgb}, 0.2)`,
              }}
            >
              <p className="whitespace-pre-wrap">{welcomeMessage}</p>
            </div>
          </div>

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                'flex gap-3',
                msg.role === 'user' ? 'flex-row-reverse' : '',
              )}
            >
              {msg.role === 'assistant' && (
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg"
                  style={{ background: `rgba(${rgb}, 0.2)` }}
                >
                  {avatarEmoji}
                </div>
              )}
              <div
                className={cn(
                  'flex max-w-[85%] flex-col gap-2',
                  msg.role === 'user' ? 'items-end' : 'items-start',
                )}
              >
                <div
                  className={cn(
                    'rounded-2xl px-4 py-3 text-sm leading-relaxed',
                    msg.role === 'user'
                      ? 'rounded-tr-md text-white'
                      : 'rounded-tl-md border border-white/10 bg-[#111b1e] text-slate-200',
                  )}
                  style={
                    msg.role === 'user'
                      ? {
                          background: `linear-gradient(135deg, rgb(${rgb}), rgba(${rgb}, 0.85))`,
                        }
                      : undefined
                  }
                >
                  {msg.role === 'user' ? (
                    <span>{msg.content}</span>
                  ) : (
                    <div className="prose prose-sm prose-invert max-w-none prose-p:my-1 prose-headings:my-2 prose-ul:my-1 prose-li:my-0">
                      {renderAssistantMarkdown(
                        msg.content,
                        sourcesForMessage(msg.id),
                      )}
                    </div>
                  )}
                </div>

                {msg.role === 'assistant' && sourcesForMessage(msg.id).length > 0 && (
                  <CitationSources
                    sources={sourcesForMessage(msg.id)}
                    themeRgb={rgb}
                    className="max-w-[85%]"
                  />
                )}

                {msg.role === 'assistant' && msg.content && (
                  <div className="flex items-center gap-0.5">
                    {/* Star / bookmark */}
                    <button
                      type="button"
                      onClick={() => handleStar(msg.id)}
                      className={cn(
                        'rounded-lg p-1.5 transition-colors',
                        starred[msg.id]
                          ? 'text-amber-400'
                          : 'text-slate-500 hover:text-slate-300',
                      )}
                      title={starred[msg.id] ? 'Unstar' : 'Star this response'}
                    >
                      <Star className={cn('h-3.5 w-3.5', starred[msg.id] && 'fill-amber-400')} />
                    </button>
                    <div className="mx-1 h-3 w-px bg-white/10" />
                    <button
                      type="button"
                      onClick={() => handleRate(msg.id, true)}
                      className={cn(
                        'rounded-lg p-1.5 transition-colors',
                        ratings[msg.id] === true
                          ? 'text-emerald-400'
                          : 'text-slate-500 hover:text-slate-300',
                      )}
                      title="Helpful"
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRate(msg.id, false)}
                      className={cn(
                        'rounded-lg p-1.5 transition-colors',
                        ratings[msg.id] === false
                          ? 'text-red-400'
                          : 'text-slate-500 hover:text-slate-300',
                      )}
                      title="Not helpful"
                    >
                      <ThumbsDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}

          {isLoading && !streamingAssistantId && (
            <div className="flex gap-3">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg"
                style={{ background: `rgba(${rgb}, 0.2)` }}
              >
                {avatarEmoji}
              </div>
              <div className="rounded-2xl rounded-tl-md border border-white/10 bg-[#111b1e] px-4 py-3">
                <span className="flex gap-1">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className="h-2 w-2 animate-bounce rounded-full"
                      style={{
                        background: `rgb(${rgb})`,
                        animationDelay: `${i * 150}ms`,
                      }}
                    />
                  ))}
                </span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Error banner */}
        {chatError && (
          <div className="mx-4 mb-2 flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-950/40 px-4 py-2.5 text-sm text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span className="flex-1">{chatError}</span>
            <button
              type="button"
              onClick={() => setChatError(null)}
              className="text-xs underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Starters */}
        {showStarters && (
          <div className="border-t border-white/5 px-4 py-3">
            <div className="mb-2 flex items-center gap-1.5 text-xs text-slate-500">
              <Sparkles className="h-3.5 w-3.5" style={{ color: `rgb(${rgb})` }} />
              Try asking
            </div>
            <div className="flex flex-wrap gap-2">
              {conversationStarters.filter(Boolean).map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => handleSend(starter)}
                  disabled={isLoading}
                  className="rounded-full border px-3 py-1.5 text-left text-xs transition-all hover:bg-white/5 disabled:opacity-50"
                  style={{
                    borderColor: `rgba(${rgb}, 0.35)`,
                    color: `rgb(${rgb})`,
                  }}
                >
                  {starter}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Input */}
        <div className="shrink-0 border-t border-white/10 bg-[#0d1719]/80 px-4 py-4 backdrop-blur-md">
          <div
            className="flex items-end gap-2 rounded-2xl border bg-[#111b1e] px-4 py-3 transition-all focus-within:ring-2"
            style={{
              borderColor: `rgba(${rgb}, 0.35)`,
              boxShadow: `0 0 0 0 rgba(${rgb}, 0)`,
            }}
          >
            <textarea
              ref={inputRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={`Ask ${name} a question…`}
              rows={1}
              disabled={isLoading}
              className="max-h-32 flex-1 resize-none bg-transparent text-sm leading-relaxed text-slate-100 outline-none placeholder:text-slate-500 disabled:opacity-50"
            />
            <button
              type="button"
              onClick={() => handleSend()}
              disabled={!inputValue.trim() || isLoading}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white transition-all hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-30"
              style={{ background: `rgb(${rgb})` }}
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-2 flex items-center justify-center gap-1 text-center text-[11px] text-slate-500">
            <ShieldCheck className="h-3 w-3 shrink-0" />
            Private to your browser tab · Not used to train AI · Verify facts with your instructor
          </p>
        </div>
      </div>
    </div>
  );
}
